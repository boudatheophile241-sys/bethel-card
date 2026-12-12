-- =============================================================================
-- Bethel Card — Étape 1 : socle
-- Organisations, membres, rôles, staff, offres et droits, abonnements, audit.
-- Référence : docs/phase-0/schema-donnees.md, docs/decisions/0002, 0003, 0007, 0008.
-- Règle : RLS activée sur toutes les tables du schéma public.
-- =============================================================================

create extension if not exists citext with schema extensions;

-- Schéma privé : fonctions d'aide, non exposé par l'API (absent de api.schemas).
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Types
-- -----------------------------------------------------------------------------
create type public.org_kind as enum ('company', 'individual');
create type public.org_status as enum ('active', 'suspended', 'deleted');
create type public.verification_status as enum ('none', 'pending', 'verified', 'rejected');
create type public.org_role as enum ('owner', 'admin', 'editor', 'member');
create type public.member_status as enum ('active', 'disabled');
create type public.staff_role as enum ('super_admin', 'operations', 'moderator', 'support');
create type public.billing_period as enum ('trial', 'monthly', 'annual');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'expired', 'canceled');
create type public.actor_kind as enum ('user', 'staff', 'system');

-- -----------------------------------------------------------------------------
-- Utilitaires
-- -----------------------------------------------------------------------------
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Référentiels
-- -----------------------------------------------------------------------------
create table public.countries (
  code char(2) primary key,
  name text not null,
  currency char(3) not null,
  phone_prefix text not null,
  active boolean not null default false
);

create table public.reserved_slugs (
  slug extensions.citext primary key,
  reason text
);

-- -----------------------------------------------------------------------------
-- Comptes utilisateurs
-- -----------------------------------------------------------------------------
create table public.user_accounts (
  id uuid primary key references auth.users (id) on delete cascade,
  first_name text check (char_length(first_name) <= 80),
  last_name text check (char_length(last_name) <= 80),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  avatar_media_id uuid,
  locale text not null default 'fr' check (locale in ('fr')),
  -- Vérification de l'adresse par notre propre jeton (ADR 0012).
  email_verified_at timestamptz,
  last_active_org_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_accounts_updated_at
  before update on public.user_accounts
  for each row execute function private.set_updated_at();

-- Création automatique du compte à l'inscription.
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_accounts (id, first_name, last_name)
  values (
    new.id,
    nullif(left(trim(new.raw_user_meta_data ->> 'first_name'), 80), ''),
    nullif(left(trim(new.raw_user_meta_data ->> 'last_name'), 80), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Organisations
-- -----------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  -- Comparaison du format sur le texte (sensible à la casse) : citext ~ ne l'est pas.
  slug extensions.citext not null unique
    check (slug::text ~ '^[a-z0-9](-?[a-z0-9])*$' and char_length(slug::text) between 3 and 40),
  name text not null check (char_length(trim(name)) between 2 and 120),
  kind public.org_kind not null default 'company',
  sector text check (char_length(sector) <= 60),
  country_code char(2) not null default 'BF' references public.countries (code),
  currency char(3) not null default 'XOF',
  tagline text check (char_length(tagline) <= 80),
  description text check (char_length(description) <= 200),
  logo_media_id uuid,
  cover_media_id uuid,
  whatsapp text check (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  website_url text check (char_length(website_url) <= 500 and website_url ~ '^https://'),
  address text check (char_length(address) <= 200),
  city text check (char_length(city) <= 80),
  opening_hours jsonb,
  status public.org_status not null default 'active',
  verification_status public.verification_status not null default 'none',
  rccm text check (char_length(rccm) <= 60),
  ifu text check (char_length(ifu) <= 60),
  verified_at timestamptz,
  verified_by uuid references auth.users (id),
  settings jsonb not null default '{}'::jsonb,
  showcase_opt_in boolean not null default false,
  lead_retention_months smallint not null default 12 check (lead_retention_months in (6, 12, 24)),
  slug_changed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger organizations_updated_at
  before update on public.organizations
  for each row execute function private.set_updated_at();

-- Refus des slugs réservés (routes de l'application, marques).
create function private.check_org_slug()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.reserved_slugs r where r.slug = new.slug) then
    raise exception 'slug_reserved' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger organizations_check_slug
  before insert or update of slug on public.organizations
  for each row execute function private.check_org_slug();

alter table public.user_accounts
  add constraint user_accounts_last_active_org_fk
  foreign key (last_active_org_id) references public.organizations (id) on delete set null;

-- -----------------------------------------------------------------------------
-- Membres d'organisation
-- -----------------------------------------------------------------------------
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.org_role not null,
  status public.member_status not null default 'active',
  profile_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index organization_members_user_idx on public.organization_members (user_id);

-- Un seul propriétaire actif par organisation.
create unique index organization_members_one_owner
  on public.organization_members (organization_id)
  where role = 'owner' and status = 'active';

create trigger organization_members_updated_at
  before update on public.organization_members
  for each row execute function private.set_updated_at();

-- On ne retire jamais le dernier propriétaire actif (sauf suppression de l'organisation).
create function private.protect_last_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'owner' and old.status = 'active' then
    if tg_op = 'DELETE'
       or new.role <> 'owner'
       or new.status <> 'active'
       or new.organization_id <> old.organization_id then
      -- Suppression en cascade de l'organisation : autorisée.
      if tg_op = 'DELETE'
         and not exists (select 1 from public.organizations o where o.id = old.organization_id) then
        return old;
      end if;
      raise exception 'last_owner' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger organization_members_protect_owner
  before update or delete on public.organization_members
  for each row execute function private.protect_last_owner();

-- -----------------------------------------------------------------------------
-- Équipe Bethel Digital
-- -----------------------------------------------------------------------------
create table public.staff_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.staff_role not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Offres, droits, abonnements
-- -----------------------------------------------------------------------------
create table public.plans (
  -- 'minimal' : droits de la version minimale (abonnement expiré). Jamais vendue.
  code text primary key check (code in ('minimal', 'starter', 'business', 'enterprise')),
  name text not null,
  monthly_price integer not null check (monthly_price >= 0),
  annual_price integer not null check (annual_price >= 0),
  currency char(3) not null default 'XOF',
  country_code char(2) not null default 'BF' references public.countries (code),
  active boolean not null default true,
  position smallint not null default 0
);

create table public.plan_entitlements (
  plan_code text not null references public.plans (code) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]*$'),
  value jsonb not null,
  primary key (plan_code, key)
);

create table public.entitlement_overrides (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  key text not null check (key ~ '^[a-z][a-z0-9_]*$'),
  value jsonb not null,
  reason text not null check (char_length(reason) between 3 and 500),
  expires_at timestamptz,
  granted_by uuid references auth.users (id),
  created_at timestamptz not null default now()
);

create index entitlement_overrides_org_idx on public.entitlement_overrides (organization_id, key);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  plan_code text not null references public.plans (code),
  billing_period public.billing_period not null,
  status public.subscription_status not null,
  current_period_start timestamptz not null,
  current_period_end timestamptz not null,
  trial_ends_at timestamptz,
  cancel_at_period_end boolean not null default false,
  renewal_reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (current_period_end > current_period_start),
  check (plan_code <> 'minimal'),
  check ((billing_period = 'trial') = (trial_ends_at is not null))
);

-- Un seul abonnement courant par organisation.
create unique index subscriptions_one_current
  on public.subscriptions (organization_id)
  where status in ('trialing', 'active', 'past_due');

create trigger subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function private.set_updated_at();

-- -----------------------------------------------------------------------------
-- Journal d'audit (ajout seul)
-- -----------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  actor_user_id uuid,
  actor_kind public.actor_kind not null,
  organization_id uuid,
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  target_table text,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  request_id text
);

create index audit_log_org_idx on public.audit_log (organization_id, occurred_at desc);

create function private.audit_log_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_log_append_only' using errcode = '42501';
end;
$$;

create trigger audit_log_no_update
  before update or delete on public.audit_log
  for each row execute function private.audit_log_immutable();

create trigger audit_log_no_truncate
  before truncate on public.audit_log
  for each statement execute function private.audit_log_immutable();

-- Écriture d'audit depuis les fonctions de la base.
create function private.write_audit(
  p_action text,
  p_organization_id uuid,
  p_target_table text default null,
  p_target_id text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_log (actor_user_id, actor_kind, organization_id, action, target_table, target_id, metadata)
  values (
    (select auth.uid()),
    case when (select auth.uid()) is null then 'system'::public.actor_kind else 'user'::public.actor_kind end,
    p_organization_id, p_action, p_target_table, p_target_id, coalesce(p_metadata, '{}'::jsonb)
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Fonctions d'aide aux politiques
-- -----------------------------------------------------------------------------
create function private.is_org_member(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = p_org
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and o.deleted_at is null
  );
$$;

create function private.has_org_role(p_org uuid, p_roles public.org_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    where m.organization_id = p_org
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and m.role = any (p_roles)
      and o.deleted_at is null
  );
$$;

-- Le staff doit être authentifié avec la double authentification (aal2), ADR 0008.
create function private.is_staff(p_roles public.staff_role[] default null)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
     and exists (
       select 1
       from public.staff_members s
       where s.user_id = (select auth.uid())
         and s.active
         and (p_roles is null or s.role = any (p_roles))
     );
$$;

-- Offre effective : offre de l'abonnement courant tant qu'il est valable,
-- délai de grâce de 7 jours inclus pour les abonnements payés, sinon 'minimal'.
create function private.effective_plan(p_org uuid, p_at timestamptz default now())
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select s.plan_code
      from public.subscriptions s
      where s.organization_id = p_org
        and s.status in ('trialing', 'active', 'past_due')
        and p_at >= s.current_period_start
        and p_at < case
          when s.billing_period = 'trial' then s.trial_ends_at
          else s.current_period_end + interval '7 days'
        end
      order by s.current_period_end desc
      limit 1
    ),
    'minimal'
  );
$$;

-- Valeur effective d'un droit : dérogation non expirée, sinon droit de l'offre effective.
-- null en JSON signifie « illimité » pour les quotas.
create function private.entitlement(p_org uuid, p_key text, p_at timestamptz default now())
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select o.value
      from public.entitlement_overrides o
      where o.organization_id = p_org
        and o.key = p_key
        and (o.expires_at is null or o.expires_at > p_at)
      order by o.created_at desc
      limit 1
    ),
    (
      select e.value
      from public.plan_entitlements e
      where e.plan_code = private.effective_plan(p_org, p_at)
        and e.key = p_key
    )
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_org_member(uuid) to authenticated, service_role;
grant execute on function private.has_org_role(uuid, public.org_role[]) to authenticated, service_role;
grant execute on function private.is_staff(public.staff_role[]) to authenticated, service_role;
grant execute on function private.effective_plan(uuid, timestamptz) to authenticated, service_role;
grant execute on function private.entitlement(uuid, text, timestamptz) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- RLS et privilèges
-- -----------------------------------------------------------------------------
alter table public.countries enable row level security;
alter table public.reserved_slugs enable row level security;
alter table public.user_accounts enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.staff_members enable row level security;
alter table public.plans enable row level security;
alter table public.plan_entitlements enable row level security;
alter table public.entitlement_overrides enable row level security;
alter table public.subscriptions enable row level security;
alter table public.audit_log enable row level security;

-- Défense en profondeur : anon n'a aucun privilège, sauf référentiels publics.
revoke all on all tables in schema public from anon;
grant select on public.countries, public.plans, public.plan_entitlements to anon;

-- Écritures directes des clients limitées aux colonnes autorisées.
revoke insert, update, delete, truncate on all tables in schema public from authenticated;
grant update (first_name, last_name, phone, avatar_media_id, last_active_org_id)
  on public.user_accounts to authenticated;
grant update (
  name, kind, sector, tagline, description, logo_media_id, cover_media_id,
  whatsapp, phone, email, website_url, address, city, opening_hours,
  settings, showcase_opt_in, lead_retention_months
) on public.organizations to authenticated;
grant update (role, status) on public.organization_members to authenticated;
grant delete on public.organization_members to authenticated;

-- Le journal d'audit n'est modifiable par personne.
revoke update, delete, truncate on public.audit_log from authenticated, service_role;

-- countries, plans, plan_entitlements : lecture publique.
create policy countries_read on public.countries for select to anon, authenticated using (true);
create policy plans_read on public.plans for select to anon, authenticated using (true);
create policy plan_entitlements_read on public.plan_entitlements for select to anon, authenticated using (true);

-- reserved_slugs : vérification de disponibilité par un utilisateur connecté.
create policy reserved_slugs_read on public.reserved_slugs for select to authenticated using (true);

-- user_accounts : chacun sa ligne ; le staff lit.
create policy user_accounts_select_self on public.user_accounts
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy user_accounts_update_self on public.user_accounts
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- organizations : membres et staff lisent ; propriétaire et admin modifient.
create policy organizations_select on public.organizations
  for select to authenticated
  using ((select private.is_org_member(id)) or (select private.is_staff()));
create policy organizations_update on public.organizations
  for update to authenticated
  using ((select private.has_org_role(id, '{owner,admin}')))
  with check ((select private.has_org_role(id, '{owner,admin}')));

-- organization_members : les membres voient leur organisation ; seul le propriétaire gère.
create policy organization_members_select on public.organization_members
  for select to authenticated
  using ((select private.is_org_member(organization_id)) or (select private.is_staff()));
create policy organization_members_update on public.organization_members
  for update to authenticated
  using ((select private.has_org_role(organization_id, '{owner}')))
  with check ((select private.has_org_role(organization_id, '{owner}')));
create policy organization_members_delete on public.organization_members
  for delete to authenticated
  using ((select private.has_org_role(organization_id, '{owner}')));

-- staff_members : visible du staff seulement ; aucune écriture cliente.
create policy staff_members_select on public.staff_members
  for select to authenticated
  using ((select private.is_staff()));

-- entitlement_overrides, subscriptions : lecture membres et staff ; écriture serveur.
create policy entitlement_overrides_select on public.entitlement_overrides
  for select to authenticated
  using ((select private.is_org_member(organization_id)) or (select private.is_staff()));
create policy subscriptions_select on public.subscriptions
  for select to authenticated
  using ((select private.is_org_member(organization_id)) or (select private.is_staff()));

-- audit_log : super-administrateur, et propriétaire pour son organisation.
create policy audit_log_select on public.audit_log
  for select to authenticated
  using (
    (select private.is_staff('{super_admin}'))
    or (organization_id is not null and (select private.has_org_role(organization_id, '{owner}')))
  );
