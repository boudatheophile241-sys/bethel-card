-- Étape 6b : confiance et modération (cadrage : schema-donnees.md § 13, ADR 0021).
--
-- - Signalements publics : écrits par le serveur après captcha et limitation
--   de débit ; jamais visibles de l'entreprise signalée.
-- - Détection automatique (liens raccourcis, domaines sur liste, schémas
--   interdits, formules d'arnaque) : par déclencheur, donc impossible à
--   contourner depuis l'application. Elle ne bloque rien, elle prévient l'équipe.
-- - Modération graduée : avertir, masquer un contenu, suspendre, supprimer.
--   Motif obligatoire, client prévenu, tout est annulable, rien n'est effacé.
-- - Badge « entreprise vérifiée » : demande du client, décision de l'équipe.

create type public.report_category as enum ('scam', 'shocking', 'impersonation', 'other');
create type public.signal_status as enum ('open', 'ignored', 'actioned');
create type public.moderation_level as enum ('warn', 'hide_content', 'suspend', 'delete');
create type public.moderation_target as enum ('service', 'product', 'project', 'profile', 'block', 'media');
create type public.verification_decision as enum ('pending', 'approved', 'rejected');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  category public.report_category not null,
  message text not null check (char_length(message) between 5 and 1000),
  reporter_contact text check (char_length(reporter_contact) <= 200),
  status public.signal_status not null default 'open',
  handled_by uuid references auth.users (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create index reports_status_idx on public.reports (status, created_at desc);
create index reports_org_idx on public.reports (organization_id);

-- Listes de la détection, en minuscules et sans accents.
create table public.moderation_terms (
  kind text not null check (kind in ('shortener', 'blocked_domain', 'scam_phrase')),
  value text not null check (value = lower(value) and char_length(value) between 3 and 120),
  primary key (kind, value)
);
insert into public.moderation_terms (kind, value) values
  ('shortener', 'bit.ly'), ('shortener', 'tinyurl.com'), ('shortener', 't.co'), ('shortener', 'ow.ly'),
  ('shortener', 'is.gd'), ('shortener', 'cutt.ly'), ('shortener', 'rebrand.ly'), ('shortener', 'shorturl.at'),
  ('shortener', 'rb.gy'), ('shortener', 'tiny.cc'), ('shortener', 'buff.ly'), ('shortener', 's.id'),
  ('scam_phrase', 'argent facile'), ('scam_phrase', 'gagnez de l''argent rapidement'),
  ('scam_phrase', 'doublez votre argent'), ('scam_phrase', 'multiplication d''argent'),
  ('scam_phrase', 'multiplication de billets'), ('scam_phrase', 'investissement garanti'),
  ('scam_phrase', 'gain garanti'), ('scam_phrase', 'gains garantis'), ('scam_phrase', 'rendement garanti'),
  ('scam_phrase', 'pret sans garantie'), ('scam_phrase', 'western union'), ('scam_phrase', 'moneygram'),
  ('scam_phrase', 'code secret orange money'), ('scam_phrase', 'envoyez votre code');

create table public.content_flags (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  source text not null check (source in ('organization', 'page', 'service', 'product', 'project', 'profile')),
  source_id uuid not null,
  reason text not null check (reason in ('shortener', 'blocked_domain', 'forbidden_scheme', 'scam_phrase', 'verified_name_changed')),
  match text not null check (char_length(match) <= 300),
  status public.signal_status not null default 'open',
  handled_by uuid references auth.users (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  -- Une alerte déjà classée ne revient pas à chaque enregistrement.
  unique (organization_id, source, source_id, reason, match)
);
create index content_flags_status_idx on public.content_flags (status, created_at desc);

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  seq bigint generated always as identity,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  report_id uuid references public.reports (id) on delete set null,
  flag_id uuid references public.content_flags (id) on delete set null,
  level public.moderation_level not null,
  target_kind public.moderation_target,
  target_id text check (char_length(target_id) <= 80),
  target_label text check (char_length(target_label) <= 200),
  reason text not null check (char_length(reason) between 5 and 500),
  actor_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  reverted_at timestamptz,
  reverted_by uuid references auth.users (id) on delete set null,
  revert_reason text check (char_length(revert_reason) between 3 and 500),
  check ((level = 'hide_content') = (target_kind is not null and target_id is not null)),
  check ((reverted_at is null) = (revert_reason is null))
);
create index moderation_actions_org_idx on public.moderation_actions (organization_id, seq desc);
-- Une même mesure n'est en vigueur qu'une fois.
create unique index moderation_actions_hidden_idx on public.moderation_actions (organization_id, target_kind, target_id)
  where level = 'hide_content' and reverted_at is null;
create unique index moderation_actions_status_idx on public.moderation_actions (organization_id, level)
  where level in ('suspend', 'delete') and reverted_at is null;

create table public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  rccm text not null check (char_length(rccm) between 5 and 60),
  ifu text check (char_length(ifu) between 3 and 60),
  document_path text not null check (char_length(document_path) <= 200 and document_path like 'org/' || organization_id::text || '/%'),
  status public.verification_decision not null default 'pending',
  requested_by uuid references auth.users (id) on delete set null,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  reason text check (char_length(reason) between 5 and 500),
  created_at timestamptz not null default now(),
  check (status <> 'rejected' or reason is not null)
);
create unique index verification_requests_pending_idx on public.verification_requests (organization_id) where status = 'pending';
create index verification_requests_org_idx on public.verification_requests (organization_id, created_at desc);

-- ------------------------------------------------------------------------ RLS
-- Lecture directe : modérateurs et super-administrateurs (double
-- authentification). Le client passe par get_my_trust, sans nom d'agent ni
-- signalement. Aucune écriture directe pour personne.
alter table public.reports enable row level security;
alter table public.moderation_terms enable row level security;
alter table public.content_flags enable row level security;
alter table public.moderation_actions enable row level security;
alter table public.verification_requests enable row level security;

create policy reports_select on public.reports for select to authenticated
  using ((select private.is_staff(array['moderator', 'super_admin']::public.staff_role[])));
create policy moderation_terms_select on public.moderation_terms for select to authenticated
  using ((select private.is_staff(array['moderator', 'super_admin']::public.staff_role[])));
create policy content_flags_select on public.content_flags for select to authenticated
  using ((select private.is_staff(array['moderator', 'super_admin']::public.staff_role[])));
create policy moderation_actions_select on public.moderation_actions for select to authenticated
  using ((select private.is_staff()));
create policy verification_requests_select on public.verification_requests for select to authenticated
  using ((select private.is_staff(array['moderator', 'super_admin']::public.staff_role[])));

revoke all on public.reports, public.moderation_terms, public.content_flags, public.moderation_actions, public.verification_requests
  from anon, authenticated;
grant select on public.reports, public.moderation_terms, public.content_flags, public.moderation_actions, public.verification_requests
  to authenticated;

-- Justificatifs RCCM : espace privé, sans aucune politique d'accès. Seul le
-- serveur y écrit (après contrôle du rôle et du fichier) et crée un lien
-- temporaire pour un modérateur.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('private-docs', 'private-docs', false, 5242880, array['image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------- e-mails sans demande
-- La file d'envoi sert aussi aux messages de l'équipe (modération, badge).
alter table public.notification_outbox alter column lead_id drop not null;
alter table public.notification_outbox add column subject text check (char_length(subject) <= 160);
alter table public.notification_outbox add column body text check (char_length(body) <= 2000);
alter table public.notification_outbox drop constraint notification_outbox_event_check;
alter table public.notification_outbox add constraint notification_outbox_event_check
  check (event in ('lead.received', 'lead.reminder_24h', 'moderation.action', 'moderation.reverted', 'verification.reviewed'));
alter table public.notification_outbox add constraint notification_outbox_content_check
  check (lead_id is not null or (subject is not null and body is not null));

drop function public.claim_notifications(integer);
create function public.claim_notifications(p_limit integer default 20)
returns table (
  id uuid, event text, recipient text, attempts smallint, org_name text, org_slug text, service_title text, lead_id uuid,
  lead_name text, lead_whatsapp text, lead_email text, lead_locality text, lead_message text, lead_created_at timestamptz,
  anonymized boolean, subject text, body text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  with due as (
    select q.id from public.notification_outbox q
    where q.status = 'pending' and q.next_attempt_at <= now()
    order by q.next_attempt_at
    limit least(greatest(p_limit, 1), 100)
    for update skip locked
  ), claimed as (
    update public.notification_outbox q
    set attempts = q.attempts + 1,
        next_attempt_at = now() + make_interval(mins => 5 * power(2, q.attempts)::int)
    from due where q.id = due.id
    returning q.*
  )
  select c.id, c.event::text, c.recipient::text, c.attempts,
         o.name::text, o.slug::text, s.title::text,
         l.id, l.name::text, l.whatsapp::text, l.email::text, l.locality::text, l.message::text, l.created_at,
         l.anonymized_at is not null, c.subject::text, c.body::text
  from claimed c
  join public.organizations o on o.id = c.organization_id
  left join public.leads l on l.id = c.lead_id
  left join public.services s on s.id = l.service_id;
end;
$$;
revoke all on function public.claim_notifications(integer) from public, anon, authenticated;
grant execute on function public.claim_notifications(integer) to service_role;

create function private.notify_managers(p_org uuid, p_event text, p_subject text, p_body text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notification_outbox (organization_id, event, recipient, subject, body)
  select distinct p_org, p_event, lower(u.email::text), left(p_subject, 160), left(p_body, 2000)
  from public.organization_members m
  join auth.users u on u.id = m.user_id
  where m.organization_id = p_org and m.status = 'active' and m.role in ('owner', 'admin') and u.email is not null;
$$;

-- -------------------------------------------------- détection automatique
create function private.scan_text(p_text text)
returns table (reason text, match text)
language sql
stable
security definer
set search_path = ''
as $$
  with t as (
    select lower(translate(coalesce(p_text, ''), 'ÀÂÄÉÈÊËÎÏÔÖÙÛÜÇàâäéèêëîïôöùûüç’', 'AAAEEEEIIOOUUUCaaaeeeeiioouuuc''')) as txt
  )
  select m.kind, m.value
  from t, public.moderation_terms m
  where case m.kind
    when 'shortener' then t.txt ~ ('(^|[^a-z0-9.-])(www\.)?' || replace(m.value, '.', '\.') || '($|[^a-z0-9.-]|\.($|[^a-z0-9]))')
    when 'blocked_domain' then t.txt ~ ('(^|[^a-z0-9-])' || replace(m.value, '.', '\.') || '($|[^a-z0-9.-]|\.($|[^a-z0-9]))')
    else position(m.value in t.txt) > 0
  end
  union all
  select 'forbidden_scheme', left(x[1], 300)
  from t, regexp_matches(t.txt, '((?:javascript|vbscript|data|file):[^\s"]+)', 'g') as x;
$$;

-- Arguments du déclencheur : type de contenu, puis colonnes à lire.
create function private.scan_content()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb := to_jsonb(new);
  v_source text := tg_argv[0];
  v_org uuid;
  v_id uuid;
  v_text text;
  v_old_name text;
begin
  if v_row ? 'publication_status' and v_row ->> 'publication_status' <> 'published' then
    return null;
  end if;
  v_org := (case when v_source = 'organization' then v_row ->> 'id' else v_row ->> 'organization_id' end)::uuid;
  v_id := (case when v_source = 'page' then v_row ->> 'page_id' else v_row ->> 'id' end)::uuid;
  select string_agg(v_row ->> tg_argv[i], E'\n') into v_text from generate_series(1, tg_nargs - 1) as i;

  insert into public.content_flags (organization_id, source, source_id, reason, match)
  select distinct v_org, v_source, v_id, s.reason, s.match from private.scan_text(v_text) as s
  on conflict (organization_id, source, source_id, reason, match) do update
    set status = 'open', handled_by = null, handled_at = null, created_at = now()
    where content_flags.status = 'actioned';

  -- Un badge obtenu sous un nom ne doit pas servir à en afficher un autre.
  if v_source = 'organization' and tg_op = 'UPDATE' then
    v_old_name := to_jsonb(old) ->> 'name';
  end if;
  if v_row ->> 'verification_status' = 'verified' and v_old_name <> v_row ->> 'name' then
    insert into public.content_flags (organization_id, source, source_id, reason, match)
    values (v_org, v_source, v_id, 'verified_name_changed', left(v_old_name || ' → ' || (v_row ->> 'name'), 300))
    on conflict (organization_id, source, source_id, reason, match) do update
      set status = 'open', handled_by = null, handled_at = null, created_at = now();
  end if;
  return null;
end;
$$;

create trigger organizations_scan after insert or update on public.organizations
  for each row execute function private.scan_content('organization', 'name', 'tagline', 'description', 'about', 'website_url', 'directions_url', 'key_figures');
create trigger services_scan after insert or update on public.services
  for each row execute function private.scan_content('service', 'title', 'description', 'price_label');
create trigger products_scan after insert or update on public.products
  for each row execute function private.scan_content('product', 'name', 'description', 'price_label');
create trigger projects_scan after insert or update on public.projects
  for each row execute function private.scan_content('project', 'title', 'description', 'category', 'location');
create trigger member_profiles_scan after insert or update on public.member_profiles
  for each row execute function private.scan_content('profile', 'first_name', 'last_name', 'job_title', 'bio');
create trigger page_versions_scan after insert on public.page_versions
  for each row execute function private.scan_content('page', 'blocks');

-- --------------------------------------------------- masquage de modération
create function private.is_hidden(p_org uuid, p_kind public.moderation_target, p_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.moderation_actions a
    where a.organization_id = p_org and a.level = 'hide_content' and a.reverted_at is null
      and a.target_kind = p_kind and a.target_id = p_id
  );
$$;

-- Le masquage de modération s'ajoute à celui des droits, au seul endroit qui
-- décide de ce qui est public. Reprises des fonctions existantes.
CREATE OR REPLACE FUNCTION private.public_page_content(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  o public.organizations%rowtype;
  v_page text;
  v_show_phones boolean;
  v_departments boolean;
  v_base jsonb;
begin
  if p_slug is null or char_length(p_slug) > 40 then
    return null;
  end if;

  select * into o
  from public.organizations
  where slug operator(extensions.=) lower(p_slug)::extensions.citext and deleted_at is null and status <> 'deleted';
  if not found then
    return null;
  end if;

  if o.status = 'suspended' then
    return jsonb_build_object(
      'state', 'suspended',
      'org', jsonb_build_object('id', o.id, 'slug', o.slug, 'name', o.name)
    );
  end if;

  v_base := jsonb_build_object(
    'id', o.id,
    'slug', o.slug,
    'name', o.name,
    'whatsapp', o.whatsapp,
    'phone', coalesce(o.phone, o.whatsapp),
    'logo', private.media_path(o.logo_media_id),
    'verified', o.verification_status = 'verified',
    'is_demo', o.is_demo,
    'indexable', coalesce((o.settings ->> 'indexable')::boolean, true) and not o.is_demo
  );

  v_page := private.entitlement(o.id, 'org_page') #>> '{}';
  if v_page is distinct from 'full' then
    return jsonb_build_object('state', 'minimal', 'org', v_base);
  end if;

  v_show_phones := coalesce((o.settings ->> 'show_member_phones')::boolean, true);
  v_departments := coalesce((private.entitlement(o.id, 'departments') #>> '{}')::boolean, false);

  return jsonb_build_object(
    'state', 'full',
    'org', v_base || jsonb_build_object(
      'sector', o.sector,
      'tagline', o.tagline,
      'description', o.description,
      'about', o.about,
      'key_figures', o.key_figures,
      'extra_phones', to_jsonb(o.extra_phones),
      'email', o.email,
      'website_url', o.website_url,
      'address', o.address,
      'city', o.city,
      'service_area', o.service_area,
      'directions_url', o.directions_url,
      'opening_hours', o.opening_hours,
      'cover', private.media_path(o.cover_media_id)
    ),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'title', s.title, 'description', s.description, 'icon', s.icon,
        'price_label', s.price_label, 'image', private.media_path(s.media_id)
      ) order by s.keep_visible desc, s.position, s.created_at)
      from (
        select * from public.services
        where organization_id = o.id and publication_status = 'published' and deleted_at is null
          and not private.is_hidden(o.id, 'service', id::text)
        order by keep_visible desc, position, created_at
        limit private.quota_limit(o.id, 'max_services')
      ) as s
    ), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'description', p.description, 'price', p.price,
        'price_label', p.price_label, 'image', private.media_path(p.media_id)
      ) order by p.keep_visible desc, p.position, p.created_at)
      from (
        select * from public.products
        where organization_id = o.id and publication_status = 'published' and deleted_at is null
          and not private.is_hidden(o.id, 'product', id::text)
        order by keep_visible desc, position, created_at
        limit private.quota_limit(o.id, 'max_products')
      ) as p
    ), '[]'::jsonb),
    'projects', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'title', p.title, 'category', p.category, 'location', p.location,
        'completed_on', p.completed_on, 'cover', private.media_path(p.cover_media_id),
        'photo_count', (select count(*) from public.project_media pm where pm.project_id = p.id)
      ) order by v.rank)
      from private.visible_project_ids(o.id) as v
      join public.projects p on p.id = v.id
    ), '[]'::jsonb),
    'team', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slug', m.slug,
        'first_name', m.first_name,
        'last_name', m.last_name,
        'job_title', m.job_title,
        'department', case when v_departments then d.name end,
        'department_position', case when v_departments then d.position end,
        'photo', private.media_path(m.photo_media_id),
        'phone', case when v_show_phones then m.phone end,
        'whatsapp', case when v_show_phones then m.whatsapp end,
        'email', m.email,
        'bio', m.bio,
        'has_own_page', m.has_own_page
      ) order by m.keep_visible desc, m.position, m.created_at)
      from (
        select * from public.member_profiles
        where organization_id = o.id and publication_status = 'published'
          and status = 'active' and deleted_at is null
          and not private.is_hidden(o.id, 'profile', id::text)
        order by keep_visible desc, position, created_at
        limit private.quota_limit(o.id, 'max_profiles')
      ) as m
      left join public.departments d on d.id = m.department_id
    ), '[]'::jsonb)
  );
end;
$function$;

CREATE OR REPLACE FUNCTION private.visible_project_ids(p_org uuid)
 RETURNS TABLE(id uuid, rank bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select p.id, row_number() over (order by p.keep_visible desc, p.position, p.created_at)
  from public.projects p
  where p.organization_id = p_org and p.publication_status = 'published' and p.deleted_at is null
    and not private.is_hidden(p_org, 'project', p.id::text)
  order by p.keep_visible desc, p.position, p.created_at
  limit private.quota_limit(p_org, 'max_projects');
$function$;

CREATE OR REPLACE FUNCTION private.media_path(p_media uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select m.path from public.media m where m.id = p_media and m.deleted_at is null
    and not private.is_hidden(m.organization_id, 'media', m.id::text);
$function$;

CREATE OR REPLACE FUNCTION public.get_public_project(p_slug text, p_project uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_org uuid;
begin
  select id into v_org
  from public.organizations
  where slug operator(extensions.=) lower(p_slug)::extensions.citext and deleted_at is null and status = 'active'
    and private.entitlement(id, 'org_page') #>> '{}' = 'full';
  if v_org is null or not exists (select 1 from private.visible_project_ids(v_org) v where v.id = p_project) then
    return null;
  end if;

  return (
    select jsonb_build_object(
      'id', p.id, 'title', p.title, 'description', p.description, 'category', p.category,
      'location', p.location, 'completed_on', p.completed_on,
      'service', (select s.title from public.services s
                  where s.id = p.service_id and s.publication_status = 'published' and s.deleted_at is null
                    and not private.is_hidden(v_org, 'service', s.id::text)),
      'photos', coalesce((
        select jsonb_agg(jsonb_build_object('path', md.path, 'width', md.width, 'height', md.height, 'alt', md.alt)
                         order by pm.position)
        from (
          select * from public.project_media where project_id = p.id order by position
          limit private.quota_limit(v_org, 'max_project_photos')
        ) as pm
        join public.media md on md.id = pm.media_id and md.deleted_at is null
      ), '[]'::jsonb)
    )
    from public.projects p
    where p.id = p_project
  );
end;
$function$;

create or replace function private.published_layout(p_org uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'version', v.version_number,
    'schema_version', v.schema_version,
    'theme', v.theme,
    'blocks', coalesce((
      select jsonb_agg(e.block order by e.ord)
      from jsonb_array_elements(v.blocks) with ordinality as e(block, ord)
      where coalesce((e.block ->> 'hidden')::boolean, false) = false
        and private.block_allowed(p_org, e.block ->> 'type')
        and not private.is_hidden(p_org, 'block', e.block ->> 'id')
    ), '[]'::jsonb)
  )
  from public.pages p
  join public.page_versions v on v.id = p.published_version_id
  where p.organization_id = p_org and p.kind = 'organization';
$$;

create or replace function public.resolve_support(p_code text)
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
      and m.status = 'active' and m.deleted_at is null
      and not private.is_hidden(m.organization_id, 'profile', m.id::text);
    return jsonb_build_object('status', 'active', 'path',
      '/' || o.slug::text || coalesce('/' || v_member, ''));
  end if;
  if s.target_kind = 'projects' then
    return jsonb_build_object('status', 'active', 'path', '/' || o.slug::text || '/realisations');
  end if;
  return jsonb_build_object('status', 'active', 'path', '/' || o.slug::text);
end;
$$;

-- ------------------------------------------------------------ signalement
create function public.submit_report(p_slug text, p_category public.report_category, p_message text, p_contact text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_id uuid;
begin
  select id into v_org from public.organizations where slug = lower(p_slug) and status = 'active' and deleted_at is null;
  if v_org is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  insert into public.reports (organization_id, category, message, reporter_contact)
  values (v_org, p_category, btrim(p_message), nullif(btrim(p_contact), ''))
  returning id into v_id;
  return v_id;
end;
$$;

-- ------------------------------------------------------------- modération
create function private.require_moderator(p_roles public.staff_role[] default array['moderator', 'super_admin']::public.staff_role[])
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staff(p_roles) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

-- Nom affiché du contenu visé ; null s'il n'appartient pas à l'entreprise.
create function private.moderation_target_label(p_org uuid, p_kind public.moderation_target, p_id text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select left(case p_kind
    when 'service' then (select 'Service : ' || s.title from public.services s where s.organization_id = p_org and s.id::text = p_id and s.deleted_at is null)
    when 'product' then (select 'Produit : ' || p.name from public.products p where p.organization_id = p_org and p.id::text = p_id and p.deleted_at is null)
    when 'project' then (select 'Réalisation : ' || p.title from public.projects p where p.organization_id = p_org and p.id::text = p_id and p.deleted_at is null)
    when 'profile' then (select 'Fiche : ' || concat_ws(' ', m.first_name, m.last_name) from public.member_profiles m where m.organization_id = p_org and m.id::text = p_id and m.deleted_at is null)
    when 'media' then (select case when o.logo_media_id::text = p_id then 'Logo' else 'Photo de couverture' end from public.organizations o where o.id = p_org and p_id in (o.logo_media_id::text, o.cover_media_id::text))
    when 'block' then (
      select 'Bloc de la page : ' || (b ->> 'type')
      from public.pages p join public.page_versions v on v.id = p.published_version_id, jsonb_array_elements(v.blocks) as b
      where p.organization_id = p_org and p.kind = 'organization' and b ->> 'id' = p_id limit 1)
  end, 200);
$$;

-- L'état de l'entreprise découle des mesures en vigueur, quel que soit
-- l'ordre dans lequel elles sont prises ou annulées.
create function private.apply_moderation_status(p_org uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.organizations o
  set status = (case
    when exists (select 1 from public.moderation_actions a where a.organization_id = p_org and a.level = 'delete' and a.reverted_at is null) then 'deleted'
    when exists (select 1 from public.moderation_actions a where a.organization_id = p_org and a.level = 'suspend' and a.reverted_at is null) then 'suspended'
    else 'active' end)::public.org_status
  where o.id = p_org;
$$;

create function public.moderate_organization(
  p_org uuid,
  p_level public.moderation_level,
  p_reason text,
  p_target_kind public.moderation_target default null,
  p_target_id text default null,
  p_report uuid default null,
  p_flag uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_label text;
  v_name text;
  v_id uuid;
begin
  perform private.require_moderator();
  -- La suppression est la mesure la plus lourde : super-administrateur seul.
  if p_level = 'delete' then
    perform private.require_moderator(array['super_admin']::public.staff_role[]);
  end if;
  if char_length(v_reason) not between 5 and 500 then
    raise exception 'invalid_reason' using errcode = 'P0001';
  end if;
  select name into v_name from public.organizations where id = p_org and deleted_at is null for update;
  if v_name is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if p_level = 'hide_content' then
    v_label := private.moderation_target_label(p_org, p_target_kind, p_target_id);
    if v_label is null then
      raise exception 'invalid_target' using errcode = 'P0001';
    end if;
  end if;
  if (p_report is not null and not exists (select 1 from public.reports where id = p_report and organization_id = p_org))
     or (p_flag is not null and not exists (select 1 from public.content_flags where id = p_flag and organization_id = p_org)) then
    raise exception 'invalid_origin' using errcode = 'P0001';
  end if;

  begin
    insert into public.moderation_actions (organization_id, report_id, flag_id, level, target_kind, target_id, target_label, reason, actor_user_id)
    values (p_org, p_report, p_flag, p_level,
      case when p_level = 'hide_content' then p_target_kind end, case when p_level = 'hide_content' then p_target_id end,
      v_label, v_reason, (select auth.uid()))
    returning id into v_id;
  exception when unique_violation then
    raise exception 'already_applied' using errcode = 'P0001';
  end;

  perform private.apply_moderation_status(p_org);
  update public.reports set status = 'actioned', handled_by = (select auth.uid()), handled_at = now() where id = p_report;
  update public.content_flags set status = 'actioned', handled_by = (select auth.uid()), handled_at = now() where id = p_flag;

  perform private.notify_managers(p_org, 'moderation.action',
    case p_level
      when 'warn' then 'Avertissement concernant votre page Bethel Card'
      when 'hide_content' then 'Un contenu de votre page Bethel Card a été masqué'
      when 'suspend' then 'Votre page Bethel Card est suspendue'
      else 'Votre page Bethel Card a été retirée' end,
    concat_ws(E'\n', 'Entreprise : ' || v_name, 'Contenu concerné : ' || v_label, 'Motif : ' || v_reason, '',
      'Aucun de vos contenus n''est effacé. Vous retrouvez cette décision dans votre espace, rubrique Vérification.',
      'Si vous pensez qu''il s''agit d''une erreur, contactez Bethel Digital.'));
  perform private.write_staff_audit('moderation.' || p_level::text, p_org, 'moderation_actions', v_id::text,
    jsonb_build_object('target_kind', p_target_kind, 'target_id', p_target_id, 'report', p_report, 'flag', p_flag));
  return v_id;
end;
$$;

create function public.revert_moderation(p_action uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.moderation_actions;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  perform private.require_moderator();
  if char_length(v_reason) not between 3 and 500 then
    raise exception 'invalid_reason' using errcode = 'P0001';
  end if;
  select * into a from public.moderation_actions where id = p_action for update;
  if a.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if a.level = 'delete' then
    perform private.require_moderator(array['super_admin']::public.staff_role[]);
  end if;
  if a.reverted_at is not null then
    raise exception 'already_reverted' using errcode = 'P0001';
  end if;
  update public.moderation_actions
  set reverted_at = now(), reverted_by = (select auth.uid()), revert_reason = v_reason
  where id = p_action;
  perform private.apply_moderation_status(a.organization_id);
  perform private.notify_managers(a.organization_id, 'moderation.reverted', 'Une mesure sur votre page Bethel Card a été annulée',
    concat_ws(E'\n', 'Contenu concerné : ' || a.target_label, 'La mesure prise le ' || to_char(a.created_at, 'DD/MM/YYYY') || ' est annulée.', 'Motif : ' || v_reason));
  perform private.write_staff_audit('moderation.reverted', a.organization_id, 'moderation_actions', p_action::text,
    jsonb_build_object('level', a.level));
  return a.organization_id;
end;
$$;

-- Classer sans suite un signalement ou une alerte automatique.
create function public.dismiss_signal(p_kind text, p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  perform private.require_moderator();
  if p_kind = 'report' then
    update public.reports set status = 'ignored', handled_by = (select auth.uid()), handled_at = now()
    where id = p_id and status = 'open' returning organization_id into v_org;
  elsif p_kind = 'flag' then
    update public.content_flags set status = 'ignored', handled_by = (select auth.uid()), handled_at = now()
    where id = p_id and status = 'open' returning organization_id into v_org;
  end if;
  if v_org is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  perform private.write_staff_audit('moderation.dismissed', v_org, case p_kind when 'report' then 'reports' else 'content_flags' end, p_id::text);
end;
$$;

-- ------------------------------------------------------------------ badge
create function public.request_verification(p_org uuid, p_rccm text, p_ifu text, p_document_path text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.organizations;
  v_id uuid;
begin
  if not private.has_org_role(p_org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into o from public.organizations where id = p_org for update;
  if o.status <> 'active' then
    raise exception 'not_active' using errcode = 'P0001';
  end if;
  if o.verification_status = 'verified' then
    raise exception 'already_verified' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.verification_requests where organization_id = p_org and status = 'pending') then
    raise exception 'already_pending' using errcode = 'P0001';
  end if;
  if (select count(*) from public.verification_requests where organization_id = p_org and created_at > now() - interval '30 days') >= 5 then
    raise exception 'too_many_requests' using errcode = 'P0001';
  end if;
  insert into public.verification_requests (organization_id, rccm, ifu, document_path, requested_by)
  values (p_org, btrim(p_rccm), nullif(btrim(p_ifu), ''), p_document_path, (select auth.uid()))
  returning id into v_id;
  update public.organizations set verification_status = 'pending' where id = p_org;
  perform private.write_audit('verification.requested', p_org, 'verification_requests', v_id::text);
  return v_id;
end;
$$;

create function public.review_verification(p_request uuid, p_approve boolean, p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.verification_requests;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform private.require_moderator();
  select * into r from public.verification_requests where id = p_request for update;
  if r.id is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if r.status <> 'pending' then
    raise exception 'already_reviewed' using errcode = 'P0001';
  end if;
  if p_approve is null or (not p_approve and char_length(coalesce(v_reason, '')) not between 5 and 500) then
    raise exception 'invalid_reason' using errcode = 'P0001';
  end if;
  update public.verification_requests
  set status = case when p_approve then 'approved' else 'rejected' end::public.verification_decision,
      reviewed_by = (select auth.uid()), reviewed_at = now(), reason = case when p_approve then null else v_reason end
  where id = p_request;
  if p_approve then
    update public.organizations
    set verification_status = 'verified', rccm = r.rccm, ifu = r.ifu, verified_at = now(), verified_by = (select auth.uid())
    where id = r.organization_id;
  else
    update public.organizations set verification_status = 'rejected' where id = r.organization_id;
  end if;
  perform private.notify_managers(r.organization_id, 'verification.reviewed',
    case when p_approve then 'Votre entreprise est vérifiée' else 'Votre demande de badge n''a pas été acceptée' end,
    case when p_approve then 'Le badge « Entreprise vérifiée » est affiché sur votre page.'
      else concat_ws(E'\n', 'Motif : ' || v_reason, '', 'Vous pouvez envoyer une nouvelle demande depuis votre espace, rubrique Vérification.') end);
  perform private.write_staff_audit(case when p_approve then 'verification.approved' else 'verification.rejected' end,
    r.organization_id, 'verification_requests', p_request::text);
  return r.organization_id;
end;
$$;

create function public.withdraw_verification(p_org uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  perform private.require_moderator();
  if char_length(v_reason) not between 5 and 500 then
    raise exception 'invalid_reason' using errcode = 'P0001';
  end if;
  update public.organizations set verification_status = 'none', verified_at = null, verified_by = null
  where id = p_org and verification_status = 'verified';
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  perform private.notify_managers(p_org, 'verification.reviewed', 'Le badge « Entreprise vérifiée » a été retiré', 'Motif : ' || v_reason);
  perform private.write_staff_audit('verification.withdrawn', p_org, 'organizations', p_org::text, jsonb_build_object('reason', v_reason));
end;
$$;

-- ---------------------------------------------------------------- lectures
create function public.admin_moderation_queue(p_status public.signal_status default 'open')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_moderator();
  return jsonb_build_object(
    'reports', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
        select r.id, r.category, r.message, r.reporter_contact, r.status, r.created_at, o.id as org_id, o.name as org_name, o.slug as org_slug, o.status as org_status
        from public.reports r join public.organizations o on o.id = r.organization_id
        where r.status = p_status order by r.created_at desc limit 100) x), '[]'::jsonb),
    'flags', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
        select f.id, f.source, f.source_id, f.reason, f.match, f.status, f.created_at, o.id as org_id, o.name as org_name, o.slug as org_slug, o.status as org_status
        from public.content_flags f join public.organizations o on o.id = f.organization_id
        where f.status = p_status order by f.created_at desc limit 100) x), '[]'::jsonb)
  );
end;
$$;

-- Fiche de l'entreprise : mesures, contenus qu'on peut masquer, badge.
create function public.admin_organization_trust(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (
    select jsonb_build_object(
      'status', o.status, 'verification_status', o.verification_status, 'verified_at', o.verified_at,
      'open_signals', (select count(*) from public.reports r where r.organization_id = o.id and r.status = 'open')
        + (select count(*) from public.content_flags f where f.organization_id = o.id and f.status = 'open'),
      'actions', coalesce((
        select jsonb_agg(jsonb_build_object(
          'id', a.id, 'level', a.level, 'target_label', a.target_label, 'reason', a.reason, 'created_at', a.created_at,
          'actor', u.email, 'reverted_at', a.reverted_at, 'revert_reason', a.revert_reason) order by a.seq desc)
        from public.moderation_actions a left join auth.users u on u.id = a.actor_user_id where a.organization_id = o.id), '[]'::jsonb),
      'targets', coalesce((
        select jsonb_agg(jsonb_build_object('kind', t.kind, 'id', t.id, 'label', private.moderation_target_label(o.id, t.kind, t.id)) order by t.kind, t.pos)
        from (
          select 'service'::public.moderation_target as kind, s.id::text as id, s.position::bigint as pos from public.services s where s.organization_id = o.id and s.publication_status = 'published' and s.deleted_at is null
          union all select 'product', p.id::text, p.position from public.products p where p.organization_id = o.id and p.publication_status = 'published' and p.deleted_at is null
          union all select 'project', p.id::text, p.position from public.projects p where p.organization_id = o.id and p.publication_status = 'published' and p.deleted_at is null
          union all select 'profile', m.id::text, m.position from public.member_profiles m where m.organization_id = o.id and m.publication_status = 'published' and m.deleted_at is null
          union all select 'media', x.id::text, x.pos from (values (o.logo_media_id, 1), (o.cover_media_id, 2)) as x (id, pos) where x.id is not null
          union all select 'block', b.value ->> 'id', b.ordinality from public.pages p join public.page_versions v on v.id = p.published_version_id, jsonb_array_elements(v.blocks) with ordinality as b
            where p.organization_id = o.id and p.kind = 'organization' and b.value ->> 'type' <> 'header'
        ) t where not private.is_hidden(o.id, t.kind, t.id)), '[]'::jsonb)
    )
    from public.organizations o where o.id = p_org and o.deleted_at is null
  );
end;
$$;

create function public.admin_verifications(p_status public.verification_decision default 'pending')
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_moderator();
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
      select v.id, v.rccm, v.ifu, v.status, v.reason, v.created_at, v.reviewed_at, u.email as reviewed_by,
             o.id as org_id, o.name as org_name, o.slug as org_slug, o.city, o.phone
      from public.verification_requests v
      join public.organizations o on o.id = v.organization_id
      left join auth.users u on u.id = v.reviewed_by
      where v.status = p_status order by v.created_at desc limit 100) x), '[]'::jsonb);
end;
$$;

-- Client : badge et décisions qui le concernent. Ni agent, ni signalement.
create function public.get_my_trust(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_org_member(p_org) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return (
    select jsonb_build_object(
      'status', o.status, 'verification_status', o.verification_status,
      'last_request', (
        select jsonb_build_object('status', v.status, 'reason', v.reason, 'created_at', v.created_at)
        from public.verification_requests v where v.organization_id = o.id order by v.created_at desc limit 1),
      'actions', coalesce((
        select jsonb_agg(jsonb_build_object('level', a.level, 'target_label', a.target_label, 'reason', a.reason,
          'created_at', a.created_at, 'reverted_at', a.reverted_at) order by a.seq desc)
        from public.moderation_actions a where a.organization_id = o.id), '[]'::jsonb))
    from public.organizations o where o.id = p_org
  );
end;
$$;

-- ------------------------------------------------------------------ droits
revoke all on function private.notify_managers(uuid, text, text, text) from public;
revoke all on function private.scan_text(text) from public;
revoke all on function private.scan_content() from public;
revoke all on function private.is_hidden(uuid, public.moderation_target, text) from public;
revoke all on function private.require_moderator(public.staff_role[]) from public;
revoke all on function private.moderation_target_label(uuid, public.moderation_target, text) from public;
revoke all on function private.apply_moderation_status(uuid) from public;

revoke all on function public.submit_report(text, public.report_category, text, text) from public, anon, authenticated;
grant execute on function public.submit_report(text, public.report_category, text, text) to service_role;

revoke all on function public.moderate_organization(uuid, public.moderation_level, text, public.moderation_target, text, uuid, uuid) from public, anon;
revoke all on function public.revert_moderation(uuid, text) from public, anon;
revoke all on function public.dismiss_signal(text, uuid) from public, anon;
revoke all on function public.request_verification(uuid, text, text, text) from public, anon;
revoke all on function public.review_verification(uuid, boolean, text) from public, anon;
revoke all on function public.withdraw_verification(uuid, text) from public, anon;
revoke all on function public.admin_moderation_queue(public.signal_status) from public, anon;
revoke all on function public.admin_organization_trust(uuid) from public, anon;
revoke all on function public.admin_verifications(public.verification_decision) from public, anon;
revoke all on function public.get_my_trust(uuid) from public, anon;
grant execute on function public.moderate_organization(uuid, public.moderation_level, text, public.moderation_target, text, uuid, uuid) to authenticated;
grant execute on function public.revert_moderation(uuid, text) to authenticated;
grant execute on function public.dismiss_signal(text, uuid) to authenticated;
grant execute on function public.request_verification(uuid, text, text, text) to authenticated;
grant execute on function public.review_verification(uuid, boolean, text) to authenticated;
grant execute on function public.withdraw_verification(uuid, text) to authenticated;
grant execute on function public.admin_moderation_queue(public.signal_status) to authenticated;
grant execute on function public.admin_organization_trust(uuid) to authenticated;
grant execute on function public.admin_verifications(public.verification_decision) to authenticated;
grant execute on function public.get_my_trust(uuid) to authenticated;
