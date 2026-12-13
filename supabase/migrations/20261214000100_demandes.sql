-- Étape 5a : demandes de clients (leads), limitation de débit, envoi public.
-- Cadrage : schema-donnees.md § 8, ADR 0001, 0003, 0007, 0008, 0012.
--
-- - Lecture : propriétaire et administrateurs de l'entreprise seulement.
--   L'équipe Bethel Digital n'a aucun accès (le « mode support » journalisé
--   viendra avec la console, étape 6).
-- - Écriture : uniquement par la fonction submit_lead, réservée au serveur
--   (clé secrète), appelée après le captcha et la limitation de débit.

create type public.lead_status as enum ('new', 'to_contact', 'in_progress', 'converted', 'lost', 'archived');
create type public.lead_source_kind as enum ('support', 'page_direct', 'shared_link', 'profile_page');

create table public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  service_id uuid,
  assigned_profile_id uuid,
  source_support_id uuid references public.supports (id) on delete set null,
  source_kind public.lead_source_kind not null default 'page_direct',
  profile_id uuid,
  -- Coordonnées et message : effacés à l'anonymisation (fin de conservation).
  name text check (char_length(name) between 2 and 80),
  whatsapp text check (whatsapp ~ '^\+[1-9][0-9]{7,14}$'),
  email text check (char_length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  locality text check (char_length(locality) <= 80),
  message text check (char_length(message) between 1 and 1000),
  status public.lead_status not null default 'new',
  consent_at timestamptz not null,
  first_response_at timestamptz,
  reminder_sent_at timestamptz,
  converted_at timestamptz,
  purge_after timestamptz not null,
  anonymized_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, organization_id),
  check (anonymized_at is not null or (name is not null and whatsapp is not null and message is not null)),
  foreign key (service_id, organization_id)
    references public.services (id, organization_id) on delete set null (service_id),
  foreign key (assigned_profile_id, organization_id)
    references public.member_profiles (id, organization_id) on delete set null (assigned_profile_id),
  foreign key (profile_id, organization_id)
    references public.member_profiles (id, organization_id) on delete set null (profile_id)
);

create index leads_org_created_idx on public.leads (organization_id, created_at desc);
create index leads_purge_idx on public.leads (purge_after) where anonymized_at is null;

create table public.lead_notes (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null,
  organization_id uuid not null,
  author_user_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (lead_id, organization_id) references public.leads (id, organization_id) on delete cascade
);

create table public.lead_events (
  id bigint generated always as identity primary key,
  lead_id uuid not null,
  organization_id uuid not null,
  event text not null check (event in ('received', 'notified', 'status_changed', 'assigned', 'reminder_sent', 'exported')),
  data jsonb not null default '{}'::jsonb,
  actor_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (lead_id, organization_id) references public.leads (id, organization_id) on delete cascade
);

create index lead_events_lead_idx on public.lead_events (lead_id, created_at);

alter table public.leads enable row level security;
alter table public.lead_notes enable row level security;
alter table public.lead_events enable row level security;

-- Lecture : gestionnaires de l'entreprise. Pas de politique staff (ADR 0007).
create policy leads_select on public.leads for select to authenticated
  using ((select private.has_org_role(organization_id, array['owner', 'admin']::public.org_role[])));
create policy lead_notes_select on public.lead_notes for select to authenticated
  using ((select private.has_org_role(organization_id, array['owner', 'admin']::public.org_role[])));
create policy lead_events_select on public.lead_events for select to authenticated
  using ((select private.has_org_role(organization_id, array['owner', 'admin']::public.org_role[])));

revoke all on public.leads, public.lead_notes, public.lead_events from anon, authenticated;
grant select on public.leads, public.lead_notes, public.lead_events to authenticated;

-- ------------------------------------------------------- limitation de débit
-- Clé : empreinte (HMAC) de l'adresse IP et de la route, calculée par
-- l'application ; jamais l'adresse en clair (ADR 0008).
create table public.rate_limits (
  key text not null check (char_length(key) between 16 and 200),
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

-- Compte un passage et dit s'il reste sous la limite. Purge au passage les
-- fenêtres de plus d'un jour.
create function public.rate_limit_hit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  if p_max < 1 or p_window_seconds not between 1 and 86400 then
    raise exception 'invalid_rate_limit' using errcode = 'P0001';
  end if;
  insert into public.rate_limits as r (key, window_start) values (p_key, v_window)
  on conflict (key, window_start) do update set hits = r.hits + 1
  returning hits into v_hits;
  if random() < 0.02 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_max;
end;
$$;

revoke all on function public.rate_limit_hit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer, integer) to service_role;

-- ------------------------------------------------------ réception possible ?
-- Une entreprise reçoit des demandes si son offre comprend le formulaire, si
-- sa page est complète et si le propriétaire a confirmé son adresse (Q 25).
create function private.accepts_leads(p_org uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((private.entitlement(p_org, 'lead_form') #>> '{}')::boolean, false)
    and private.entitlement(p_org, 'org_page') #>> '{}' = 'full'
    and exists (
      select 1
      from public.organization_members m
      join public.user_accounts u on u.id = m.user_id
      where m.organization_id = p_org and m.role = 'owner' and m.status = 'active' and u.email_verified_at is not null
    );
$$;

revoke all on function private.accepts_leads(uuid) from public;

-- ------------------------------------------------------------ envoi public
create function public.submit_lead(
  p_slug text,
  p_service uuid,
  p_support_code text,
  p_name text,
  p_whatsapp text,
  p_email text,
  p_locality text,
  p_message text,
  p_consent boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.organizations%rowtype;
  v_service public.services%rowtype;
  v_assigned uuid;
  v_assigned_whatsapp text;
  v_support uuid;
  v_lead uuid;
begin
  select * into o from public.organizations where slug = lower(p_slug) and status = 'active';
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if not private.accepts_leads(o.id) then
    raise exception 'not_accepting' using errcode = 'P0001';
  end if;
  if p_consent is not true then
    raise exception 'consent_required' using errcode = 'P0001';
  end if;

  if p_service is not null then
    select * into v_service from public.services
    where id = p_service and organization_id = o.id and publication_status = 'published' and deleted_at is null;
    if not found then
      raise exception 'invalid_service' using errcode = 'P0001';
    end if;
    -- Routage au responsable du service (Business et plus) : fiche active,
    -- publiée et désignée pour recevoir des demandes.
    if coalesce((private.entitlement(o.id, 'lead_routing') #>> '{}')::boolean, false) then
      select p.id, p.whatsapp into v_assigned, v_assigned_whatsapp
      from public.member_profiles p
      where p.id = v_service.responsible_profile_id and p.organization_id = o.id
        and p.status = 'active' and p.publication_status = 'published' and p.receives_leads and p.deleted_at is null;
    end if;
  end if;

  if p_support_code is not null then
    select id into v_support from public.supports
    where code = upper(p_support_code) and organization_id = o.id and status = 'active';
  end if;

  insert into public.leads (
    organization_id, service_id, assigned_profile_id, source_support_id, source_kind,
    name, whatsapp, email, locality, message, consent_at, purge_after
  ) values (
    o.id, v_service.id, v_assigned, v_support, case when v_support is not null then 'support' else 'page_direct' end::public.lead_source_kind,
    btrim(p_name), p_whatsapp, nullif(lower(btrim(p_email)), ''), nullif(btrim(p_locality), ''), btrim(p_message),
    now(), now() + make_interval(months => o.lead_retention_months)
  )
  returning id into v_lead;

  insert into public.lead_events (lead_id, organization_id, event, data)
  values (v_lead, o.id, 'received', jsonb_build_object('service_id', v_service.id, 'assigned_profile_id', v_assigned, 'support_id', v_support));

  -- Pour le lien « Continuer sur WhatsApp » : le responsable s'il a un numéro,
  -- sinon l'entreprise. Aucune donnée de la demande n'est renvoyée.
  return jsonb_build_object(
    'lead_id', v_lead,
    'whatsapp', coalesce(v_assigned_whatsapp, o.whatsapp),
    'service_title', v_service.title
  );
end;
$$;

revoke all on function public.submit_lead(text, uuid, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.submit_lead(text, uuid, text, text, text, text, text, text, boolean) to service_role;

-- ------------------------------------------------------- page publique
-- La page dit si elle reçoit des demandes : sinon, les boutons « Demander un
-- devis » restent des liens WhatsApp (Q 25).
create or replace function public.get_public_page(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_page jsonb := private.public_page_content(p_slug);
  v_org uuid;
  v_layout jsonb;
begin
  if v_page is null or v_page ->> 'state' is distinct from 'full' then
    return v_page;
  end if;
  v_org := (v_page #>> '{org,id}')::uuid;
  v_layout := private.published_layout(v_org);
  return v_page || jsonb_build_object(
    'layout', v_layout,
    'layout_media', private.layout_media(v_org, v_layout -> 'blocks'),
    'studio_blocks', private.entitlement(v_org, 'studio_blocks') #>> '{}',
    'theme_level', private.entitlement(v_org, 'theme_level') #>> '{}',
    'remove_branding', coalesce((private.entitlement(v_org, 'remove_branding') #>> '{}')::boolean, false),
    'accepts_leads', private.accepts_leads(v_org)
  );
end;
$$;
