-- Étape 6c : pilotage, journal, équipe et mode support (ADR 0007, ADR 0022).
--
-- Mode support : le client ouvre l'accès à ses demandes pour 2 heures. Les
-- tables de demandes ne reçoivent AUCUNE politique pour l'équipe : une
-- politique ne sait pas journaliser. L'équipe lit par deux fonctions qui
-- vérifient la session et écrivent chaque lecture dans le journal.

-- ------------------------------------------------- journal : correction
-- Le propriétaire lisait aussi les lignes écrites par l'équipe (montant noté
-- à une activation, signalement classé, identifiant de l'agent). Il garde les
-- lignes de son entreprise ; ce qui le concerne côté équipe lui est montré par
-- les fonctions prévues (abonnement, décisions, mode support).
drop policy audit_log_select on public.audit_log;
create policy audit_log_select on public.audit_log
  for select to authenticated
  using (
    (select private.is_staff('{super_admin}'))
    or (organization_id is not null and actor_kind <> 'staff'
        and (select private.has_org_role(organization_id, '{owner}')))
  );

-- ------------------------------------------------------ mode support
create table public.support_access_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  opened_by uuid references auth.users (id) on delete set null,
  reason text not null check (char_length(reason) between 5 and 500),
  started_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 hours',
  closed_at timestamptz,
  check (expires_at > started_at and expires_at <= started_at + interval '2 hours')
);
create index support_access_sessions_org_idx on public.support_access_sessions (organization_id, started_at desc);

alter table public.support_access_sessions enable row level security;
create policy support_access_sessions_select on public.support_access_sessions for select to authenticated
  using ((select private.has_org_role(organization_id, '{owner,admin}')) or (select private.is_staff()));
revoke all on public.support_access_sessions from anon, authenticated;
grant select on public.support_access_sessions to authenticated;
grant select, insert, update, delete on public.support_access_sessions to service_role;

create function private.open_support_session(p_org uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.support_access_sessions
  where organization_id = p_org and closed_at is null and expires_at > now()
  order by started_at desc limit 1;
$$;

create function public.open_support_access(p_org uuid, p_reason text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  s public.support_access_sessions;
begin
  if not private.has_org_role(p_org, '{owner,admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_reason) not between 5 and 500 then
    raise exception 'invalid_reason' using errcode = 'P0001';
  end if;
  -- Verrou : deux envois simultanés n'ouvrent qu'un accès.
  perform 1 from public.organizations where id = p_org for update;
  if private.open_support_session(p_org) is not null then
    raise exception 'already_open' using errcode = 'P0001';
  end if;
  insert into public.support_access_sessions (organization_id, opened_by, reason)
  values (p_org, (select auth.uid()), v_reason) returning * into s;
  perform private.write_audit('support_mode.opened', p_org, 'support_access_sessions', s.id::text);
  return s.expires_at;
end;
$$;

create function public.close_support_access(p_org uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.has_org_role(p_org, '{owner,admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.support_access_sessions set closed_at = now()
  where organization_id = p_org and closed_at is null and expires_at > now()
  returning id into v_id;
  if v_id is not null then
    perform private.write_audit('support_mode.closed', p_org, 'support_access_sessions', v_id::text);
  end if;
end;
$$;

-- Client : accès en cours, accès passés et lectures faites, sans nom d'agent.
create function public.get_my_support_access(p_org uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_org_role(p_org, '{owner,admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'open', (select jsonb_build_object('reason', s.reason, 'started_at', s.started_at, 'expires_at', s.expires_at)
             from public.support_access_sessions s where s.id = private.open_support_session(p_org)),
    'sessions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'reason', s.reason, 'started_at', s.started_at,
        'ended_at', case when s.closed_at is not null then s.closed_at when s.expires_at <= now() then s.expires_at end,
        'reads', coalesce((
          select jsonb_agg(jsonb_build_object(
            'at', a.occurred_at, 'kind', a.action,
            'lead_id', l.id, 'lead_name', l.name) order by a.id)
          from public.audit_log a
          left join public.leads l on a.action = 'support_mode.lead_viewed' and l.organization_id = p_org and l.id::text = a.target_id
          where a.organization_id = p_org and a.actor_kind = 'staff'
            and a.action in ('support_mode.leads_listed', 'support_mode.lead_viewed')
            and a.metadata ->> 'session' = s.id::text), '[]'::jsonb)
      ) order by s.started_at desc)
      from (select * from public.support_access_sessions where organization_id = p_org order by started_at desc limit 10) s
    ), '[]'::jsonb)
  );
end;
$$;

-- Équipe : session ouverte exigée, sinon refus.
create function private.require_support_session(p_org uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_session uuid;
begin
  if not private.is_staff('{support,super_admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  v_session := private.open_support_session(p_org);
  if v_session is null then
    raise exception 'no_support_session' using errcode = '42501';
  end if;
  return v_session;
end;
$$;

create function public.support_list_leads(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid := private.require_support_session(p_org);
  v_leads jsonb;
begin
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) into v_leads from (
    select l.id, l.name, l.status, l.created_at, l.anonymized_at is not null as anonymized, s.title as service
    from public.leads l left join public.services s on s.id = l.service_id
    where l.organization_id = p_org order by l.created_at desc limit 100) x;
  perform private.write_staff_audit('support_mode.leads_listed', p_org, 'leads', null,
    jsonb_build_object('session', v_session, 'count', jsonb_array_length(v_leads)));
  return jsonb_build_object(
    'org', (select jsonb_build_object('id', o.id, 'name', o.name) from public.organizations o where o.id = p_org),
    'session', (select jsonb_build_object('reason', s.reason, 'expires_at', s.expires_at) from public.support_access_sessions s where s.id = v_session),
    'leads', v_leads);
end;
$$;

-- Une demande, en lecture seule. Les notes internes du client restent privées :
-- l'équipe n'en voit que le nombre.
create function public.support_read_lead(p_org uuid, p_lead uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session uuid := private.require_support_session(p_org);
  v_lead jsonb;
begin
  select jsonb_build_object(
    'id', l.id, 'name', l.name, 'whatsapp', l.whatsapp, 'email', l.email, 'locality', l.locality, 'message', l.message,
    'status', l.status, 'created_at', l.created_at, 'first_response_at', l.first_response_at, 'anonymized_at', l.anonymized_at,
    'org_name', o.name, 'service', s.title, 'assigned', nullif(btrim(p.first_name || ' ' || p.last_name), ''),
    'support', coalesce(sp.label, sp.code),
    'notes', (select count(*) from public.lead_notes n where n.lead_id = l.id),
    'emails', coalesce((
      select jsonb_agg(jsonb_build_object('event', q.event, 'status', q.status, 'created_at', q.created_at, 'sent_at', q.sent_at) order by q.created_at)
      from public.notification_outbox q where q.lead_id = l.id), '[]'::jsonb)
  ) into v_lead
  from public.leads l
  join public.organizations o on o.id = l.organization_id
  left join public.services s on s.id = l.service_id
  left join public.member_profiles p on p.id = l.assigned_profile_id
  left join public.supports sp on sp.id = l.source_support_id
  where l.id = p_lead and l.organization_id = p_org;
  if v_lead is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  perform private.write_staff_audit('support_mode.lead_viewed', p_org, 'leads', p_lead::text, jsonb_build_object('session', v_session));
  return v_lead;
end;
$$;

create function public.admin_support_sessions()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staff('{support,super_admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('org_id', o.id, 'org_name', o.name, 'reason', s.reason, 'started_at', s.started_at, 'expires_at', s.expires_at) order by s.expires_at)
    from public.support_access_sessions s join public.organizations o on o.id = s.organization_id
    where s.closed_at is null and s.expires_at > now()), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------- vue générale
create function public.admin_dashboard()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_month timestamptz := date_trunc('month', now() at time zone 'Africa/Ouagadougou') at time zone 'Africa/Ouagadougou';
  v_prev timestamptz := (date_trunc('month', now() at time zone 'Africa/Ouagadougou') - interval '1 month') at time zone 'Africa/Ouagadougou';
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'organizations', (select count(*) from public.organizations where deleted_at is null),
    'new_7_days', (select count(*) from public.organizations where deleted_at is null and created_at > now() - interval '7 days'),
    'by_plan', coalesce((
      select jsonb_object_agg(k, n) from (
        select case when s.id is not null and p.plan <> 'minimal' then 'trial' else p.plan end as k, count(*) as n
        from public.organizations o
        cross join lateral (select private.effective_plan(o.id) as plan) p
        left join public.subscriptions s on s.organization_id = o.id and s.status = 'trialing' and s.billing_period = 'trial'
        where o.deleted_at is null group by 1) x), '{}'::jsonb),
    'expiring', (select count(*) from public.organizations o where o.deleted_at is null and private.access_until(o.id) between now() and now() + interval '7 days'),
    'open_signals', (select count(*) from public.reports where status = 'open') + (select count(*) from public.content_flags where status = 'open'),
    'pending_verifications', (select count(*) from public.verification_requests where status = 'pending'),
    'support_sessions', (select count(*) from public.support_access_sessions where closed_at is null and expires_at > now()),
    'revenue_month', (select coalesce(sum(amount_collected), 0) from public.subscription_grants where revoked_at is null and created_at >= v_month),
    'revenue_previous_month', (select coalesce(sum(amount_collected), 0) from public.subscription_grants where revoked_at is null and created_at >= v_prev and created_at < v_month),
    'recent', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc) from (
        select id, name, city, created_at from public.organizations where deleted_at is null order by created_at desc limit 5) x), '[]'::jsonb)
  );
end;
$$;

-- ------------------------------------------- volumes et statistiques
-- Nombres seulement : ni nom, ni coordonnée, ni message (ADR 0007).
create function public.admin_lead_volumes(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_today date := (now() at time zone 'Africa/Ouagadougou')::date;
  v_from date := v_today - (v_days - 1);
  v_since timestamptz := v_from::timestamp at time zone 'Africa/Ouagadougou';
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'days', v_days,
    'total', (select count(*) from public.leads where created_at >= v_since),
    'by_status', coalesce((select jsonb_object_agg(status, n) from (select status, count(*) as n from public.leads where created_at >= v_since group by status) x), '{}'::jsonb),
    'by_plan', coalesce((select jsonb_object_agg(plan, n) from (
      select private.effective_plan(organization_id) as plan, sum(n) as n
      from (select organization_id, count(*) as n from public.leads where created_at >= v_since group by 1) y group by 1) x), '{}'::jsonb),
    'by_day', (select jsonb_agg(jsonb_build_object('day', g.d::date, 'count', coalesce(x.n, 0)) order by g.d)
      from generate_series(v_from::timestamp, v_today::timestamp, interval '1 day') as g(d)
      left join (select (created_at at time zone 'Africa/Ouagadougou')::date as day, count(*) as n from public.leads where created_at >= v_since group by 1) x on x.day = g.d::date),
    'by_org', coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc, x.name) from (
      select o.id, o.name, count(*) as count, count(*) filter (where l.status = 'converted') as converted
      from public.leads l join public.organizations o on o.id = l.organization_id
      where l.created_at >= v_since group by o.id, o.name order by count(*) desc, o.name limit 50) x), '[]'::jsonb)
  );
end;
$$;

create function public.admin_platform_stats(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_days integer := least(greatest(coalesce(p_days, 30), 1), 365);
  v_today date := (now() at time zone 'Africa/Ouagadougou')::date;
  v_from date := v_today - (v_days - 1);
begin
  if not private.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return (
    with src as materialized (
      select d.organization_id, d.day, d.channel, d.event_type, d.count::bigint as n
      from public.analytics_daily d where d.day >= v_from and d.day < v_today
      union all
      select e.organization_id, v_today, e.channel, e.event_type, 1
      from public.analytics_events e where e.occurred_at >= (v_today::timestamp at time zone 'Africa/Ouagadougou')
    )
    select jsonb_build_object(
      'days', v_days,
      'totals', (select jsonb_build_object(
        'views', coalesce(sum(n) filter (where event_type = 'page_view'), 0),
        'interactions', coalesce(sum(n) filter (where event_type not in ('page_view', 'lead_submitted', 'lead_converted')), 0),
        'leads', coalesce(sum(n) filter (where event_type = 'lead_submitted'), 0),
        'conversions', coalesce(sum(n) filter (where event_type = 'lead_converted'), 0)) from src),
      'by_channel', coalesce((select jsonb_object_agg(channel, n) from (select channel, sum(n) as n from src where event_type = 'page_view' group by channel) x), '{}'::jsonb),
      'by_day', (select jsonb_agg(jsonb_build_object('day', g.d::date, 'count', coalesce(x.n, 0)) order by g.d)
        from generate_series(v_from::timestamp, v_today::timestamp, interval '1 day') as g(d)
        left join (select day, sum(n) as n from src where event_type = 'page_view' group by day) x on x.day = g.d::date),
      'by_org', coalesce((select jsonb_agg(to_jsonb(x) order by x.count desc, x.name) from (
        select o.id, o.name, sum(s.n) as count from src s join public.organizations o on o.id = s.organization_id
        where s.event_type = 'page_view' group by o.id, o.name order by sum(s.n) desc, o.name limit 20) x), '[]'::jsonb)
    )
  );
end;
$$;

-- -------------------------------------------------------------- journal
create function public.admin_audit_log(p_category text default null, p_org uuid default null, p_before bigint default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staff('{super_admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(to_jsonb(x) order by x.id desc) from (
      select a.id, a.occurred_at, a.actor_kind, u.email as actor, a.organization_id as org_id, o.name as org_name,
             a.action, a.target_table, a.metadata
      from public.audit_log a
      left join auth.users u on u.id = a.actor_user_id
      left join public.organizations o on o.id = a.organization_id
      where (p_category is null or split_part(a.action, '.', 1) = p_category)
        and (p_org is null or a.organization_id = p_org)
        and (p_before is null or a.id < p_before)
      order by a.id desc limit 50) x), '[]'::jsonb);
end;
$$;

-- --------------------------------------------------------------- équipe
create function public.admin_team()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_staff('{super_admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'user_id', s.user_id, 'email', u.email, 'role', s.role, 'active', s.active, 'created_at', s.created_at,
      'me', s.user_id = (select auth.uid())) order by s.active desc, s.created_at)
    from public.staff_members s join auth.users u on u.id = s.user_id), '[]'::jsonb);
end;
$$;

-- Personne ne modifie son propre accès : il reste donc toujours au moins un
-- super-administrateur actif, celui qui agit.
create function private.require_team_manager()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Verrou d'abord : deux retraits croisés simultanés ne passent pas ensemble.
  perform 1 from public.staff_members where role = 'super_admin' order by user_id for update;
  if not private.is_staff('{super_admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
end;
$$;

-- Le compte doit exister et avoir confirmé son adresse : sinon quelqu'un
-- pourrait s'inscrire avec l'adresse d'un collègue et recevoir ses droits.
create function public.add_staff_member(p_email text, p_role public.staff_role)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid;
begin
  perform private.require_team_manager();
  select u.id into v_user from auth.users u join public.user_accounts c on c.id = u.id
  where lower(u.email::text) = lower(btrim(p_email)) and c.email_verified_at is not null;
  if v_user is null then
    raise exception 'account_not_found' using errcode = 'P0001';
  end if;
  insert into public.staff_members (user_id, role) values (v_user, p_role) on conflict do nothing;
  if not found then
    raise exception 'already_member' using errcode = 'P0001';
  end if;
  perform private.write_staff_audit('staff.granted', null, 'staff_members', v_user::text, jsonb_build_object('role', p_role));
end;
$$;

create function public.update_staff_member(p_user uuid, p_role public.staff_role, p_active boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.staff_members;
begin
  perform private.require_team_manager();
  if p_user = (select auth.uid()) then
    raise exception 'own_access' using errcode = 'P0001';
  end if;
  select * into s from public.staff_members where user_id = p_user for update;
  if s.user_id is null or p_role is null or p_active is null then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if s.role = p_role and s.active = p_active then
    return;
  end if;
  update public.staff_members set role = p_role, active = p_active where user_id = p_user;
  perform private.write_staff_audit('staff.updated', null, 'staff_members', p_user::text,
    jsonb_build_object('role_before', s.role, 'role', p_role, 'active_before', s.active, 'active', p_active));
end;
$$;

-- --------------------------------------------------------------- droits
revoke all on function private.open_support_session(uuid) from public;
revoke all on function private.require_support_session(uuid) from public;
revoke all on function private.require_team_manager() from public;
do $$
declare
  f text;
begin
  foreach f in array array[
    'open_support_access(uuid, text)', 'close_support_access(uuid)', 'get_my_support_access(uuid)',
    'support_list_leads(uuid)', 'support_read_lead(uuid, uuid)', 'admin_support_sessions()',
    'admin_dashboard()', 'admin_lead_volumes(integer)', 'admin_platform_stats(integer)',
    'admin_audit_log(text, uuid, bigint)', 'admin_team()',
    'add_staff_member(text, public.staff_role)', 'update_staff_member(uuid, public.staff_role, boolean)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
