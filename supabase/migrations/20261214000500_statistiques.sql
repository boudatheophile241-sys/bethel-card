-- Étape 5c : statistiques de base.
-- Cadrage : schema-donnees.md § 11, routes.md (règles de mesure), Q 15, Q 16.
-- - Événements en ajout seul, sans IP, cookie, identifiant ni empreinte.
-- - Écriture par le serveur seulement, après filtrage des robots et des
--   aperçus de liens (application) ; une même action n'est comptée qu'une fois
--   par chargement de page (jeton aléatoire créé à chaque chargement).
-- - Demandes et conversions écrites par la base elle-même (déclencheurs).
-- - Lecture par une fonction qui applique le niveau de l'offre
--   (analytics_level) et l'historique permis (analytics_history_days).

create type public.analytics_page_kind as enum ('organization', 'profile');
create type public.analytics_channel as enum ('qr', 'nfc', 'link', 'direct');
create type public.analytics_event_type as enum (
  'page_view',
  'click_whatsapp', 'click_call', 'click_email', 'click_website', 'vcard_download', 'share', 'quote_form_open',
  'lead_submitted', 'lead_converted'
);
create type public.device_class as enum ('mobile', 'tablet', 'desktop');

create table public.analytics_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  page_kind public.analytics_page_kind not null default 'organization',
  profile_id uuid references public.member_profiles (id) on delete set null,
  support_id uuid references public.supports (id) on delete set null,
  channel public.analytics_channel not null default 'direct',
  event_type public.analytics_event_type not null,
  target text check (char_length(target) <= 80),
  device_class public.device_class,
  referrer_host text check (char_length(referrer_host) <= 253),
  occurred_at timestamptz not null default now()
);

create index analytics_events_org_time_idx on public.analytics_events (organization_id, occurred_at);

-- Ajout seul : ni modification ni suppression, sauf la purge à 13 mois.
create function private.analytics_events_append_only()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' and current_setting('bethel.analytics_purge', true) = 'on' then
    return old;
  end if;
  raise exception 'append_only' using errcode = 'P0001';
end;
$$;

create trigger analytics_events_no_update
  before update or delete on public.analytics_events
  for each row execute function private.analytics_events_append_only();

-- Dédoublonnage sans suivi : jeton aléatoire d'un chargement de page, gardé
-- un jour au plus, jamais relié à une personne.
create table public.analytics_seen (
  token uuid not null,
  event_type public.analytics_event_type not null,
  target text not null default '',
  seen_at timestamptz not null default now(),
  primary key (token, event_type, target)
);

create table public.analytics_daily (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  day date not null,
  page_kind public.analytics_page_kind not null,
  profile_id uuid,
  support_id uuid,
  channel public.analytics_channel not null,
  event_type public.analytics_event_type not null,
  target text,
  count integer not null check (count > 0),
  unique nulls not distinct (organization_id, day, page_kind, profile_id, support_id, channel, event_type, target)
);

create index analytics_daily_org_day_idx on public.analytics_daily (organization_id, day);

alter table public.analytics_events enable row level security;
alter table public.analytics_seen enable row level security;
alter table public.analytics_daily enable row level security;
revoke all on public.analytics_events, public.analytics_seen, public.analytics_daily from anon, authenticated;
grant select, insert, delete on public.analytics_events, public.analytics_seen to service_role;
grant select, insert, update, delete on public.analytics_daily to service_role;

-- ------------------------------------------------------ demandes (source)
alter table public.leads add column source_channel public.analytics_channel;

drop function public.submit_lead(text, uuid, text, text, text, text, text, text, boolean);

create function public.submit_lead(
  p_slug text,
  p_service uuid,
  p_support_code text,
  p_name text,
  p_whatsapp text,
  p_email text,
  p_locality text,
  p_message text,
  p_consent boolean,
  p_channel text default null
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
    organization_id, service_id, assigned_profile_id, source_support_id, source_kind, source_channel,
    name, whatsapp, email, locality, message, consent_at, purge_after
  ) values (
    o.id, v_service.id, v_assigned, v_support, case when v_support is not null then 'support' else 'page_direct' end::public.lead_source_kind,
    case when p_channel in ('qr', 'nfc', 'link', 'direct') then p_channel::public.analytics_channel
         when v_support is not null then 'qr'::public.analytics_channel else null end,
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

revoke all on function public.submit_lead(text, uuid, text, text, text, text, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.submit_lead(text, uuid, text, text, text, text, text, text, boolean, text) to service_role;

-- Demande reçue et demande convertie : comptées par la base, pas par la page.
create function private.on_lead_analytics()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.analytics_events (organization_id, support_id, channel, event_type, target)
    values (new.organization_id, new.source_support_id, coalesce(new.source_channel, 'direct'), 'lead_submitted',
            (select left(title, 80) from public.services where id = new.service_id));
  elsif new.converted_at is not null and old.converted_at is null then
    insert into public.analytics_events (organization_id, support_id, channel, event_type, target)
    values (new.organization_id, new.source_support_id, coalesce(new.source_channel, 'direct'), 'lead_converted',
            (select left(title, 80) from public.services where id = new.service_id));
  end if;
  return null;
end;
$$;

create trigger leads_analytics
  after insert or update of converted_at on public.leads
  for each row execute function private.on_lead_analytics();

-- ----------------------------------------------------- écriture (serveur)
-- Appelée par l'application après filtrage des robots. Renvoie vrai si
-- l'événement est compté (faux : déjà compté pour ce chargement, ou page
-- inconnue).
create function public.record_page_event(
  p_slug text,
  p_member_slug text,
  p_event text,
  p_channel text,
  p_support_code text,
  p_target text,
  p_device text,
  p_referrer_host text,
  p_token uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_profile uuid;
  v_support uuid;
  v_channel public.analytics_channel;
  v_target text := left(nullif(btrim(p_target), ''), 80);
  v_rows integer;
begin
  if p_event not in ('page_view', 'click_whatsapp', 'click_call', 'click_email', 'click_website', 'vcard_download', 'share', 'quote_form_open')
     or p_token is null then
    raise exception 'invalid_event' using errcode = 'P0001';
  end if;

  select id into v_org from public.organizations where slug = lower(p_slug) and status = 'active' and deleted_at is null;
  if v_org is null then
    return false;
  end if;
  if p_member_slug is not null then
    select id into v_profile from public.member_profiles
    where organization_id = v_org and slug = lower(p_member_slug) and status = 'active' and deleted_at is null;
    if v_profile is null then
      return false;
    end if;
  end if;
  if p_support_code is not null then
    select id into v_support from public.supports
    where code = upper(p_support_code) and organization_id = v_org and status = 'active';
  end if;
  -- Canal QR ou NFC seulement s'il vient d'un support actif de l'entreprise.
  v_channel := case
    when v_support is not null and p_channel = 'nfc' then 'nfc'
    when v_support is not null then 'qr'
    when p_channel = 'link' then 'link'
    else 'direct' end;

  insert into public.analytics_seen (token, event_type, target)
  values (p_token, p_event::public.analytics_event_type, coalesce(v_target, ''))
  on conflict do nothing;
  get diagnostics v_rows = row_count;
  if v_rows = 0 then
    return false;
  end if;

  insert into public.analytics_events (organization_id, page_kind, profile_id, support_id, channel, event_type, target, device_class, referrer_host)
  values (v_org, case when v_profile is null then 'organization' else 'profile' end::public.analytics_page_kind, v_profile, v_support,
          v_channel, p_event::public.analytics_event_type, v_target,
          case when p_device in ('mobile', 'tablet', 'desktop') then p_device::public.device_class end,
          left(nullif(lower(p_referrer_host), ''), 253));
  return true;
end;
$$;

revoke all on function public.record_page_event(text, text, text, text, text, text, text, text, uuid) from public, anon, authenticated;
grant execute on function public.record_page_event(text, text, text, text, text, text, text, text, uuid) to service_role;

-- ----------------------------------------------------------- agrégats
-- Recalcule les jours à partir de p_from (fuseau de Ouagadougou), depuis les
-- événements : toujours recalculable.
create function private.refresh_analytics_daily(p_from date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  delete from public.analytics_daily where day >= p_from;
  insert into public.analytics_daily (organization_id, day, page_kind, profile_id, support_id, channel, event_type, target, count)
  select organization_id, (occurred_at at time zone 'Africa/Ouagadougou')::date, page_kind, profile_id, support_id, channel, event_type, target, count(*)
  from public.analytics_events
  where occurred_at >= (p_from::timestamp at time zone 'Africa/Ouagadougou')
  group by 1, 2, 3, 4, 5, 6, 7, 8;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function private.refresh_analytics_daily(date) from public;

-- Purge : événements bruts après 13 mois, jetons après un jour (Q 16 : les
-- agrégats restent tant que le compte existe).
create function private.purge_analytics()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('bethel.analytics_purge', 'on', true);
  delete from public.analytics_events where occurred_at < now() - interval '13 months';
  perform set_config('bethel.analytics_purge', 'off', true);
  delete from public.analytics_seen where seen_at < now() - interval '1 day';
end;
$$;

revoke all on function private.purge_analytics() from public;

-- ------------------------------------------------------------ lecture
-- Gestionnaires seulement. Jours passés depuis les agrégats, jour en cours
-- depuis les événements (chiffres à jour sans attendre la tâche horaire).
create function public.get_org_stats(p_org uuid, p_days integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_level text;
  v_max integer;
  v_days integer;
  v_today date := (now() at time zone 'Africa/Ouagadougou')::date;
  v_from date;
  v_result jsonb;
begin
  if not private.has_org_role(p_org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  v_level := coalesce(private.entitlement(p_org, 'analytics_level') #>> '{}', 'totals');
  v_max := coalesce((private.entitlement(p_org, 'analytics_history_days') #>> '{}')::integer, 30);
  v_days := least(greatest(coalesce(p_days, 30), 1), v_max);
  v_from := v_today - (v_days - 1);

  create temporary table if not exists pg_temp.stats_src (
    day date, page_kind public.analytics_page_kind, profile_id uuid, support_id uuid,
    channel public.analytics_channel, event_type public.analytics_event_type, target text, n bigint
  ) on commit drop;
  truncate pg_temp.stats_src;
  insert into pg_temp.stats_src
  select d.day, d.page_kind, d.profile_id, d.support_id, d.channel, d.event_type, d.target, d.count
  from public.analytics_daily d
  where d.organization_id = p_org and d.day >= v_from and d.day < v_today
  union all
  select (e.occurred_at at time zone 'Africa/Ouagadougou')::date, e.page_kind, e.profile_id, e.support_id, e.channel, e.event_type, e.target, 1
  from public.analytics_events e
  where e.organization_id = p_org and e.occurred_at >= (v_today::timestamp at time zone 'Africa/Ouagadougou');

  select jsonb_build_object(
    'level', v_level,
    'days', v_days,
    'max_days', v_max,
    'from', v_from,
    'totals', jsonb_build_object(
      'views', coalesce(sum(n) filter (where event_type = 'page_view'), 0),
      'interactions', coalesce(sum(n) filter (where event_type in ('click_whatsapp', 'click_call', 'click_email', 'click_website', 'vcard_download', 'share', 'quote_form_open')), 0),
      'leads', coalesce(sum(n) filter (where event_type = 'lead_submitted'), 0),
      'conversions', coalesce(sum(n) filter (where event_type = 'lead_converted'), 0)
    )
  ) into v_result
  from pg_temp.stats_src;

  v_result := v_result || jsonb_build_object('by_day', coalesce((
    select jsonb_agg(jsonb_build_object('day', g.d, 'views', coalesce(x.views, 0), 'leads', coalesce(x.leads, 0)) order by g.d)
    from (select generate_series(v_from, v_today, interval '1 day')::date as d) as g
    left join (
      select day, sum(n) filter (where event_type = 'page_view') as views, sum(n) filter (where event_type = 'lead_submitted') as leads
      from pg_temp.stats_src group by day
    ) as x on x.day = g.d
  ), '[]'::jsonb));

  if v_level in ('detailed', 'team') then
    v_result := v_result || jsonb_build_object(
      'by_channel', coalesce((
        select jsonb_object_agg(channel, n) from (
          select channel, sum(n) as n from pg_temp.stats_src where event_type = 'page_view' group by channel
        ) as c), '{}'::jsonb),
      'by_button', coalesce((
        select jsonb_object_agg(event_type, n) from (
          select event_type, sum(n) as n from pg_temp.stats_src
          where event_type not in ('page_view', 'lead_submitted', 'lead_converted') group by event_type
        ) as b), '{}'::jsonb),
      'by_support', coalesce((
        select jsonb_agg(jsonb_build_object('id', sp.id, 'code', sp.code, 'label', sp.label, 'type', sp.type,
                 'views', coalesce(x.views, 0), 'leads', coalesce(x.leads, 0)) order by coalesce(x.views, 0) desc, sp.code)
        from public.supports sp
        left join (
          select support_id, sum(n) filter (where event_type = 'page_view') as views, sum(n) filter (where event_type = 'lead_submitted') as leads
          from pg_temp.stats_src where support_id is not null group by support_id
        ) as x on x.support_id = sp.id
        where sp.organization_id = p_org and (sp.status = 'active' or x.support_id is not null)
      ), '[]'::jsonb)
    );
  end if;

  if v_level = 'team' then
    v_result := v_result || jsonb_build_object('by_profile', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', btrim(p.first_name || ' ' || p.last_name), 'views', x.views) order by x.views desc)
      from (
        select profile_id, sum(n) as views from pg_temp.stats_src
        where event_type = 'page_view' and profile_id is not null group by profile_id
      ) as x
      join public.member_profiles p on p.id = x.profile_id
    ), '[]'::jsonb));
  end if;

  return v_result;
end;
$$;

revoke all on function public.get_org_stats(uuid, integer) from public, anon;
grant execute on function public.get_org_stats(uuid, integer) to authenticated;

-- ------------------------------------------------- tâche horaire
create or replace function private.run_hourly_jobs()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reminders integer := private.queue_lead_reminders();
  v_anonymized integer := private.anonymize_expired_leads();
  v_aggregated integer := private.refresh_analytics_daily(((now() at time zone 'Africa/Ouagadougou')::date) - 1);
  v_url text;
  v_secret text;
  v_called boolean := false;
begin
  perform private.purge_analytics();
  if to_regclass('vault.decrypted_secrets') is not null and to_regnamespace('net') is not null then
    execute $q$select max(decrypted_secret) filter (where name = 'bethel_app_url'),
                      max(decrypted_secret) filter (where name = 'bethel_cron_secret')
               from vault.decrypted_secrets where name in ('bethel_app_url', 'bethel_cron_secret')$q$
      into v_url, v_secret;
    if v_url like 'https://%' and length(v_secret) >= 32 then
      execute $q$select net.http_post(url := $1, headers := $2, body := '{}'::jsonb, timeout_milliseconds := 30000)$q$
        using rtrim(v_url, '/') || '/api/taches/notifications',
              jsonb_build_object('Authorization', 'Bearer ' || v_secret, 'Content-Type', 'application/json');
      v_called := true;
    end if;
  end if;
  return jsonb_build_object('reminders', v_reminders, 'anonymized', v_anonymized, 'aggregated_rows', v_aggregated, 'delivery_called', v_called);
end;
$$;
