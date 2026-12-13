-- =============================================================================
-- Bethel Card — Étape 3a : supports (QR code et NFC), ADR 0006 et 0015
--
-- Un support = un code court, adresse permanente /c/{code}. Bethel Digital crée
-- les codes par lots ; le client active un code (non attribué → son
-- entreprise), le nomme, choisit sa destination, le désactive.
--
-- Toute modification passe par une fonction de la base, qui contrôle les
-- droits et les quotas et écrit l'historique dans la même transaction. Les
-- clients n'ont aucun droit d'écriture directe sur ces tables.
-- =============================================================================

create type public.support_type as enum ('card', 'sign', 'stand', 'badge', 'table', 'vehicle', 'sticker', 'digital');
create type public.support_status as enum ('unassigned', 'active', 'disabled');
-- 'quote_form' est prévu pour l'étape 5 (page de demande de devis) ; refusé d'ici là.
create type public.support_target as enum ('organization_page', 'profile_page', 'projects', 'quote_form');
create type public.support_event_kind as enum (
  'created', 'activated', 'retargeted', 'renamed', 'disabled', 'enabled', 'transferred_org', 'released'
);

-- Alphabet des codes : 2-9 et A-Z sans I, L, O (31 signes, ni 0/O ni 1/I/L).
create function private.valid_support_code(p_code text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_code ~ '^[2-9A-HJKMNP-Z]{6}$';
$$;

-- --------------------------------------------------------------------- tables
create table public.support_batches (
  id uuid primary key default gen_random_uuid(),
  label text not null check (char_length(label) between 1 and 120),
  support_type public.support_type not null,
  has_nfc boolean not null default false,
  quantity integer not null check (quantity between 1 and 500),
  -- Codes d'essai : jamais imprimés pour un client (domaine définitif absent).
  is_test boolean not null default false,
  notes text check (char_length(notes) <= 1000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.supports (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (private.valid_support_code(code)),
  batch_id uuid references public.support_batches (id),
  organization_id uuid references public.organizations (id),
  type public.support_type not null,
  has_nfc boolean not null default false,
  is_test boolean not null default false,
  label text check (char_length(label) between 1 and 80),
  status public.support_status not null default 'unassigned',
  target_kind public.support_target not null default 'organization_page',
  target_profile_id uuid,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Non attribué ⇔ sans organisation.
  check ((status = 'unassigned') = (organization_id is null)),
  check ((target_kind = 'profile_page') = (target_profile_id is not null)),
  -- La fiche visée appartient à la même organisation.
  foreign key (target_profile_id, organization_id) references public.member_profiles (id, organization_id)
);

create index supports_organization_idx on public.supports (organization_id, activated_at);

-- Historique en ajout seul : preuve en cas de litige (ADR 0006).
create table public.support_events (
  id bigint generated always as identity primary key,
  support_id uuid not null references public.supports (id),
  organization_id uuid references public.organizations (id),
  event public.support_event_kind not null,
  from_value jsonb,
  to_value jsonb,
  actor_user_id uuid references auth.users (id) on delete set null,
  actor_kind public.actor_kind not null,
  created_at timestamptz not null default now()
);

create index support_events_support_idx on public.support_events (support_id, created_at);
create index support_events_organization_idx on public.support_events (organization_id, created_at);

create function private.support_events_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'support_events_append_only' using errcode = '42501';
end;
$$;

create trigger support_events_no_update
  before update or delete on public.support_events
  for each row execute function private.support_events_immutable();
create trigger support_events_no_truncate
  before truncate on public.support_events
  for each statement execute function private.support_events_immutable();

-- Un support n'est jamais supprimé (un code imprimé reste valable à vie).
create function private.supports_no_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'support_never_deleted' using errcode = '42501';
end;
$$;

create trigger supports_no_delete
  before delete on public.supports
  for each row execute function private.supports_no_delete();

-- ------------------------------------------------------------------------ RLS
alter table public.support_batches enable row level security;
alter table public.supports enable row level security;
alter table public.support_events enable row level security;

create policy support_batches_select on public.support_batches for select to authenticated
  using ((select private.is_staff()));
create policy supports_select on public.supports for select to authenticated
  using ((select private.is_org_member(organization_id)) or (select private.is_staff()));
create policy support_events_select on public.support_events for select to authenticated
  using ((select private.is_org_member(organization_id)) or (select private.is_staff()));

revoke all on public.support_batches, public.supports, public.support_events from anon, authenticated;
grant select on public.support_batches, public.supports, public.support_events to authenticated;
grant select on public.support_batches, public.supports, public.support_events to service_role;

-- ------------------------------------------------------------------ fonctions
-- Code aléatoire (6 signes parmi 31, environ 887 millions de combinaisons),
-- tiré de gen_random_uuid (générateur cryptographique).
create function private.new_support_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_bytes bytea := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
  v_code text := '';
begin
  for i in 0..5 loop
    v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 31) + 1, 1);
  end loop;
  return v_code;
end;
$$;

create function private.support_event(
  p_support uuid, p_org uuid, p_event public.support_event_kind, p_from jsonb, p_to jsonb, p_actor public.actor_kind
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.support_events (support_id, organization_id, event, from_value, to_value, actor_user_id, actor_kind)
  values (p_support, p_org, p_event, p_from, p_to, (select auth.uid()), p_actor);
$$;

-- Supports actifs au-delà du quota de l'offre (les plus récemment activés).
-- Ils redirigent vers la page de l'entreprise et ne sont plus modifiables.
create function private.support_over_quota(p_support uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with s as (select organization_id, activated_at, id from public.supports where id = p_support)
  select coalesce((
    select count(*) >= private.quota_limit(s.organization_id, 'max_supports')
    from public.supports o
    where o.organization_id = s.organization_id
      and o.status = 'active'
      and o.id <> s.id
      and (o.activated_at, o.id) < (s.activated_at, s.id)
  ), false)
  from s;
$$;

-- Destination valide pour une organisation.
create function private.check_support_target(p_org uuid, p_kind public.support_target, p_profile uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_kind = 'quote_form' then
    raise exception 'target_not_available' using errcode = '22023';
  end if;
  if (p_kind = 'profile_page') <> (p_profile is not null) then
    raise exception 'invalid_target' using errcode = '22023';
  end if;
  if p_kind = 'profile_page' and not exists (
    select 1 from public.member_profiles
    where id = p_profile and organization_id = p_org and deleted_at is null
  ) then
    raise exception 'invalid_target' using errcode = '22023';
  end if;
end;
$$;

-- Bethel Digital : création d'un lot de codes (opérations ou super admin).
create function public.create_support_batch(
  p_label text,
  p_type public.support_type,
  p_quantity integer,
  p_has_nfc boolean default false,
  p_is_test boolean default false,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_batch uuid;
  v_support uuid;
  v_code text;
begin
  if not private.is_staff(array['super_admin', 'operations']::public.staff_role[]) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  insert into public.support_batches (label, support_type, has_nfc, quantity, is_test, notes, created_by)
  values (p_label, p_type, coalesce(p_has_nfc, false), p_quantity, coalesce(p_is_test, false), nullif(p_notes, ''), (select auth.uid()))
  returning id into v_batch;

  for i in 1..p_quantity loop
    loop
      v_code := private.new_support_code();
      exit when not exists (select 1 from public.supports where code = v_code);
    end loop;
    insert into public.supports (code, batch_id, type, has_nfc, is_test)
    values (v_code, v_batch, p_type, coalesce(p_has_nfc, false), coalesce(p_is_test, false))
    returning id into v_support;
    perform private.support_event(v_support, null, 'created', null, jsonb_build_object('batch_id', v_batch), 'staff');
  end loop;

  insert into public.audit_log (actor_user_id, actor_kind, organization_id, action, target_table, target_id, metadata)
  values ((select auth.uid()), 'staff', null, 'support.batch_created', 'support_batches', v_batch::text,
          jsonb_build_object('quantity', p_quantity, 'type', p_type, 'is_test', coalesce(p_is_test, false)));
  return v_batch;
end;
$$;

-- Client : activation d'un code non attribué (preuve de possession : le scan).
create function public.activate_support(
  p_code text,
  p_org uuid,
  p_label text,
  p_target public.support_target default 'organization_page',
  p_profile uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.supports%rowtype;
  v_limit integer;
begin
  if not private.has_org_role(p_org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;

  select * into s from public.supports where code = upper(p_code) for update;
  if not found or s.status <> 'unassigned' then
    -- Même réponse pour un code inconnu ou déjà pris : rien à apprendre.
    raise exception 'code_unavailable' using errcode = '22023';
  end if;

  v_limit := private.quota_limit(p_org, 'max_supports');
  if v_limit is not null and (
    select count(*) from public.supports where organization_id = p_org and status = 'active'
  ) >= v_limit then
    raise exception 'quota_exceeded:max_supports' using errcode = '22023';
  end if;

  perform private.check_support_target(p_org, p_target, p_profile);

  update public.supports
  set organization_id = p_org, status = 'active', label = nullif(btrim(p_label), ''),
      target_kind = p_target, target_profile_id = p_profile, activated_at = now(), updated_at = now()
  where id = s.id;

  perform private.support_event(s.id, p_org, 'activated', null,
    jsonb_build_object('label', nullif(btrim(p_label), ''), 'target_kind', p_target, 'target_profile_id', p_profile), 'user');
  perform private.write_audit('support.activated', p_org, 'supports', s.id::text, jsonb_build_object('code', s.code));
  return s.id;
end;
$$;

-- Client : nom et destination d'un support de son entreprise.
create function public.update_support(
  p_support uuid,
  p_label text,
  p_target public.support_target,
  p_profile uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.supports%rowtype;
  v_label text := nullif(btrim(p_label), '');
begin
  select * into s from public.supports where id = p_support for update;
  if not found or s.organization_id is null
     or not private.has_org_role(s.organization_id, array['owner', 'admin']::public.org_role[]) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if private.support_over_quota(s.id) then
    raise exception 'quota_exceeded:max_supports' using errcode = '22023';
  end if;

  perform private.check_support_target(s.organization_id, p_target, p_profile);

  if v_label is distinct from s.label then
    perform private.support_event(s.id, s.organization_id, 'renamed',
      jsonb_build_object('label', s.label), jsonb_build_object('label', v_label), 'user');
  end if;
  if p_target <> s.target_kind or p_profile is distinct from s.target_profile_id then
    perform private.support_event(s.id, s.organization_id, 'retargeted',
      jsonb_build_object('target_kind', s.target_kind, 'target_profile_id', s.target_profile_id),
      jsonb_build_object('target_kind', p_target, 'target_profile_id', p_profile), 'user');
    perform private.write_audit('support.retargeted', s.organization_id, 'supports', s.id::text,
      jsonb_build_object('target_kind', p_target));
  end if;

  update public.supports
  set label = v_label, target_kind = p_target, target_profile_id = p_profile, updated_at = now()
  where id = s.id;
end;
$$;

-- Client : désactiver ou réactiver un support de son entreprise.
create function public.set_support_active(p_support uuid, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.supports%rowtype;
  v_limit integer;
begin
  select * into s from public.supports where id = p_support for update;
  if not found or s.organization_id is null
     or not private.has_org_role(s.organization_id, array['owner', 'admin']::public.org_role[]) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if (s.status = 'active') = p_active then
    return;
  end if;

  if p_active then
    v_limit := private.quota_limit(s.organization_id, 'max_supports');
    if v_limit is not null and (
      select count(*) from public.supports where organization_id = s.organization_id and status = 'active'
    ) >= v_limit then
      raise exception 'quota_exceeded:max_supports' using errcode = '22023';
    end if;
  end if;

  update public.supports
  set status = case when p_active then 'active' else 'disabled' end::public.support_status,
      -- Réactivé : compté comme le plus récent pour les quotas.
      activated_at = case when p_active then now() else activated_at end,
      updated_at = now()
  where id = s.id;

  perform private.support_event(s.id, s.organization_id,
    case when p_active then 'enabled' else 'disabled' end::public.support_event_kind, null, null, 'user');
  perform private.write_audit(case when p_active then 'support.enabled' else 'support.disabled' end,
    s.organization_id, 'supports', s.id::text, '{}'::jsonb);
end;
$$;

-- Résolution de /c/{code}, appelée par la redirection (lecture publique).
-- Ne renvoie que ce que la redirection révèle de toute façon : l'adresse de
-- destination. Rien sur un code non attribué.
create function public.resolve_support(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  s public.supports%rowtype;
  o public.organizations%rowtype;
  v_member text;
begin
  if p_code is null or not private.valid_support_code(upper(p_code)) then
    return jsonb_build_object('status', 'unknown');
  end if;
  select * into s from public.supports where code = upper(p_code);
  if not found then
    return jsonb_build_object('status', 'unknown');
  end if;
  if s.status = 'unassigned' then
    return jsonb_build_object('status', 'unassigned');
  end if;

  select * into o from public.organizations where id = s.organization_id;
  if o.deleted_at is not null or o.status = 'deleted' then
    return jsonb_build_object('status', 'disabled');
  end if;
  if s.status = 'disabled' then
    return jsonb_build_object('status', 'disabled', 'org_slug',
      case when o.status = 'active' then o.slug::text end);
  end if;

  -- Organisation suspendue, offre expirée ou support hors quota : page de
  -- l'entreprise, qui s'affiche elle-même suspendue ou en version minimale.
  if o.status <> 'active' or private.support_over_quota(s.id) then
    return jsonb_build_object('status', 'active', 'path', '/' || o.slug::text);
  end if;

  if s.target_kind = 'profile_page' then
    select m.slug::text into v_member
    from public.member_profiles m
    where m.id = s.target_profile_id and m.has_own_page and m.publication_status = 'published'
      and m.status = 'active' and m.deleted_at is null;
    return jsonb_build_object('status', 'active', 'path',
      '/' || o.slug::text || coalesce('/' || v_member, ''));
  end if;
  if s.target_kind = 'projects' then
    return jsonb_build_object('status', 'active', 'path', '/' || o.slug::text || '/realisations');
  end if;
  return jsonb_build_object('status', 'active', 'path', '/' || o.slug::text);
end;
$$;

revoke all on function private.valid_support_code(text) from public;
revoke all on function private.new_support_code() from public;
revoke all on function private.support_event(uuid, uuid, public.support_event_kind, jsonb, jsonb, public.actor_kind) from public;
revoke all on function private.support_over_quota(uuid) from public;
revoke all on function private.check_support_target(uuid, public.support_target, uuid) from public;
revoke all on function private.support_events_immutable() from public;
revoke all on function private.supports_no_delete() from public;
grant execute on function private.valid_support_code(text) to authenticated, service_role;

revoke all on function public.create_support_batch(text, public.support_type, integer, boolean, boolean, text) from public, anon;
revoke all on function public.activate_support(text, uuid, text, public.support_target, uuid) from public, anon;
revoke all on function public.update_support(uuid, text, public.support_target, uuid) from public, anon;
revoke all on function public.set_support_active(uuid, boolean) from public, anon;
revoke all on function public.resolve_support(text) from public;
grant execute on function public.create_support_batch(text, public.support_type, integer, boolean, boolean, text) to authenticated;
grant execute on function public.activate_support(text, uuid, text, public.support_target, uuid) to authenticated;
grant execute on function public.update_support(uuid, text, public.support_target, uuid) to authenticated;
grant execute on function public.set_support_active(uuid, boolean) to authenticated;
grant execute on function public.resolve_support(text) to anon, authenticated, service_role;
