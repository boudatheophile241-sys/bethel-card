-- Étape 5b : notifications, file d'envoi des e-mails, suivi des demandes,
-- relance à 24 h, effacement à la fin de la conservation.
-- Cadrage : ADR 0001 (canaux), 0003 (conservation), 0007 (confidentialité).

alter table public.lead_events drop constraint lead_events_event_check;
alter table public.lead_events add constraint lead_events_event_check
  check (event in ('received', 'notified', 'status_changed', 'assigned', 'reminder_sent', 'exported', 'note_added', 'responded'));

-- ------------------------------------------------ notifications dans l'espace
-- Sans donnée du client : le titre et le service seulement. Le contenu se lit
-- dans la demande, sous la RLS des demandes.
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  event text not null check (event in ('lead.received', 'lead.reminder_24h')),
  lead_id uuid,
  title text not null check (char_length(title) <= 120),
  body text check (char_length(body) <= 200),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (lead_id, organization_id) references public.leads (id, organization_id) on delete cascade
);

create index notifications_user_idx on public.notifications (user_id, created_at desc) where read_at is null;

alter table public.notifications enable row level security;
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = (select auth.uid()) and (select private.is_org_member(organization_id)));
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;

-- ------------------------------------------------------- file d'envoi
-- Commune à tous les canaux (ADR 0001). Le contenu du message est construit au
-- moment de l'envoi à partir de la demande : rien n'est copié ici, et une
-- demande effacée n'est plus envoyée.
create table public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  lead_id uuid not null,
  event text not null check (event in ('lead.received', 'lead.reminder_24h')),
  channel text not null default 'email' check (channel in ('email')),
  recipient text not null check (char_length(recipient) <= 254),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed', 'skipped')),
  attempts smallint not null default 0,
  next_attempt_at timestamptz not null default now(),
  sent_at timestamptz,
  last_error text check (char_length(last_error) <= 500),
  created_at timestamptz not null default now(),
  foreign key (lead_id, organization_id) references public.leads (id, organization_id) on delete cascade
);

create index notification_outbox_due_idx on public.notification_outbox (next_attempt_at) where status = 'pending';

alter table public.notification_outbox enable row level security;
revoke all on public.notification_outbox from anon, authenticated;
grant select, insert, update, delete on public.notification_outbox to service_role;

-- --------------------------------------------------------- destinataires
-- Gestionnaires actifs (propriétaire, administrateurs) ; en Business et plus,
-- aussi l'adresse de la fiche du responsable du service, s'il en a une.
create function private.enqueue_lead_notifications(p_lead uuid, p_event text)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.leads%rowtype;
  v_notify text;
  v_service text;
  v_title text;
  v_count integer;
begin
  select * into l from public.leads where id = p_lead;
  if not found or l.anonymized_at is not null then
    return 0;
  end if;
  v_notify := private.entitlement(l.organization_id, 'lead_notify') #>> '{}';
  if v_notify is null or v_notify = 'none' then
    return 0;
  end if;
  select title into v_service from public.services where id = l.service_id;
  v_title := case p_event when 'lead.received' then 'Nouvelle demande de devis' else 'Demande sans réponse depuis 24 h' end;

  insert into public.notifications (organization_id, user_id, event, lead_id, title, body)
  select l.organization_id, m.user_id, p_event, l.id, v_title, v_service
  from public.organization_members m
  where m.organization_id = l.organization_id and m.status = 'active' and m.role in ('owner', 'admin');

  insert into public.notification_outbox (organization_id, lead_id, event, recipient)
  select distinct l.organization_id, l.id, p_event, lower(e.email)
  from (
    select u.email::text as email
    from public.organization_members m
    join auth.users u on u.id = m.user_id
    where m.organization_id = l.organization_id and m.status = 'active' and m.role in ('owner', 'admin')
    union
    select p.email
    from public.member_profiles p
    where v_notify = 'responsible' and p.id = l.assigned_profile_id and p.status = 'active' and p.deleted_at is null
  ) as e
  where e.email is not null;
  get diagnostics v_count = row_count;

  insert into public.lead_events (lead_id, organization_id, event, data)
  values (l.id, l.organization_id, case p_event when 'lead.received' then 'notified' else 'reminder_sent' end,
          jsonb_build_object('emails', v_count));
  return v_count;
end;
$$;

revoke all on function private.enqueue_lead_notifications(uuid, text) from public;

create function private.on_lead_received()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.enqueue_lead_notifications(new.id, 'lead.received');
  return null;
end;
$$;

create trigger leads_notify_received
  after insert on public.leads
  for each row execute function private.on_lead_received();

-- ------------------------------------------------------- envoi (serveur)
-- Réserve un lot : la tentative suivante est repoussée tout de suite, pour
-- qu'un envoi concurrent ne prenne pas les mêmes lignes.
create function public.claim_notifications(p_limit integer default 20)
returns table (
  id uuid, event text, recipient text, attempts smallint,
  org_name text, org_slug text, service_title text,
  lead_id uuid, lead_name text, lead_whatsapp text, lead_email text, lead_locality text, lead_message text, lead_created_at timestamptz,
  anonymized boolean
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
         l.anonymized_at is not null
  from claimed c
  join public.leads l on l.id = c.lead_id
  join public.organizations o on o.id = c.organization_id
  left join public.services s on s.id = l.service_id;
end;
$$;

create function public.complete_notification(p_id uuid, p_status text, p_error text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_status not in ('sent', 'retry', 'skipped') then
    raise exception 'invalid_status' using errcode = 'P0001';
  end if;
  update public.notification_outbox
  set status = case
        when p_status = 'sent' then 'sent'
        when p_status = 'skipped' then 'skipped'
        when attempts >= 5 then 'failed'
        else 'pending' end,
      sent_at = case when p_status = 'sent' then now() end,
      last_error = left(p_error, 500)
  where id = p_id;
end;
$$;

revoke all on function public.claim_notifications(integer) from public, anon, authenticated;
revoke all on function public.complete_notification(uuid, text, text) from public, anon, authenticated;
grant execute on function public.claim_notifications(integer) to service_role;
grant execute on function public.complete_notification(uuid, text, text) to service_role;

-- ------------------------------------------------------ suivi (espace client)
-- Gestionnaires seulement ; niveau d'accès donné par le droit lead_inbox :
-- full (statuts, notes, réattribution), simple (réponse), readonly (lecture).
create function private.lead_for_manager(p_lead uuid, p_need text)
returns public.leads
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  l public.leads%rowtype;
  v_inbox text;
begin
  select * into l from public.leads where id = p_lead;
  if not found or not private.has_org_role(l.organization_id, array['owner', 'admin']::public.org_role[]) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if l.anonymized_at is not null then
    raise exception 'anonymized' using errcode = 'P0001';
  end if;
  v_inbox := coalesce(private.entitlement(l.organization_id, 'lead_inbox') #>> '{}', 'readonly');
  if v_inbox = 'readonly' or (p_need = 'full' and v_inbox <> 'full') then
    raise exception 'entitlement_required:lead_inbox' using errcode = 'P0001';
  end if;
  return l;
end;
$$;

revoke all on function private.lead_for_manager(uuid, text) from public;

create function public.set_lead_status(p_lead uuid, p_status public.lead_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.leads%rowtype := private.lead_for_manager(p_lead, 'full');
begin
  if l.status = p_status then
    return;
  end if;
  update public.leads
  set status = p_status,
      first_response_at = case when p_status <> 'new' then coalesce(first_response_at, now()) else first_response_at end,
      converted_at = case when p_status = 'converted' then coalesce(converted_at, now()) else converted_at end,
      updated_at = now()
  where id = l.id;
  insert into public.lead_events (lead_id, organization_id, event, data, actor_user_id)
  values (l.id, l.organization_id, 'status_changed', jsonb_build_object('from', l.status, 'to', p_status), (select auth.uid()));
end;
$$;

create function public.add_lead_note(p_lead uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.leads%rowtype := private.lead_for_manager(p_lead, 'full');
  v_id uuid;
begin
  insert into public.lead_notes (lead_id, organization_id, author_user_id, body)
  values (l.id, l.organization_id, (select auth.uid()), btrim(p_body))
  returning id into v_id;
  insert into public.lead_events (lead_id, organization_id, event, actor_user_id)
  values (l.id, l.organization_id, 'note_added', (select auth.uid()));
  return v_id;
end;
$$;

-- « Répondre sur WhatsApp » : la première réponse arrête la relance.
create function public.mark_lead_responded(p_lead uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.leads%rowtype := private.lead_for_manager(p_lead, 'simple');
begin
  if l.first_response_at is not null then
    return;
  end if;
  update public.leads set first_response_at = now(), updated_at = now() where id = l.id;
  insert into public.lead_events (lead_id, organization_id, event, actor_user_id)
  values (l.id, l.organization_id, 'responded', (select auth.uid()));
end;
$$;

create function public.assign_lead(p_lead uuid, p_profile uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  l public.leads%rowtype := private.lead_for_manager(p_lead, 'full');
begin
  if not coalesce((private.entitlement(l.organization_id, 'lead_reassign') #>> '{}')::boolean, false) then
    raise exception 'entitlement_required:lead_reassign' using errcode = 'P0001';
  end if;
  if p_profile is not null and not exists (
    select 1 from public.member_profiles
    where id = p_profile and organization_id = l.organization_id and status = 'active' and deleted_at is null
  ) then
    raise exception 'invalid_profile' using errcode = 'P0001';
  end if;
  if l.assigned_profile_id is not distinct from p_profile then
    return;
  end if;
  update public.leads set assigned_profile_id = p_profile, updated_at = now() where id = l.id;
  insert into public.lead_events (lead_id, organization_id, event, data, actor_user_id)
  values (l.id, l.organization_id, 'assigned', jsonb_build_object('from', l.assigned_profile_id, 'to', p_profile), (select auth.uid()));
end;
$$;

create function public.mark_lead_notifications_read(p_lead uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.notifications set read_at = now()
  where user_id = (select auth.uid()) and lead_id = p_lead and read_at is null;
$$;

-- Export : permis à toutes les offres, même expirées (droit lead_export),
-- et journalisé.
create function public.log_lead_export(p_org uuid, p_count integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_org_role(p_org, array['owner', 'admin']::public.org_role[]) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if not coalesce((private.entitlement(p_org, 'lead_export') #>> '{}')::boolean, false) then
    raise exception 'entitlement_required:lead_export' using errcode = 'P0001';
  end if;
  perform private.write_audit('lead.exported', p_org, 'leads', null, jsonb_build_object('count', p_count));
end;
$$;

revoke all on function public.set_lead_status(uuid, public.lead_status) from public, anon;
revoke all on function public.add_lead_note(uuid, text) from public, anon;
revoke all on function public.mark_lead_responded(uuid) from public, anon;
revoke all on function public.assign_lead(uuid, uuid) from public, anon;
revoke all on function public.mark_lead_notifications_read(uuid) from public, anon;
revoke all on function public.log_lead_export(uuid, integer) from public, anon;
grant execute on function public.set_lead_status(uuid, public.lead_status) to authenticated;
grant execute on function public.add_lead_note(uuid, text) to authenticated;
grant execute on function public.mark_lead_responded(uuid) to authenticated;
grant execute on function public.assign_lead(uuid, uuid) to authenticated;
grant execute on function public.mark_lead_notifications_read(uuid) to authenticated;
grant execute on function public.log_lead_export(uuid, integer) to authenticated;

-- ------------------------------------------------- tâches périodiques
-- Relance à 24 h (Business et plus) : demande encore « nouvelle », sans
-- réponse, jamais relancée.
create function private.queue_lead_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_count integer := 0;
begin
  for r in
    select l.id from public.leads l
    where l.status = 'new' and l.first_response_at is null and l.reminder_sent_at is null
      and l.anonymized_at is null and l.created_at <= now() - interval '24 hours'
      and coalesce((private.entitlement(l.organization_id, 'lead_reminder') #>> '{}')::boolean, false)
    for update skip locked
  loop
    update public.leads set reminder_sent_at = now() where id = r.id;
    perform private.enqueue_lead_notifications(r.id, 'lead.reminder_24h');
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

-- Fin de conservation (ADR 0003) : coordonnées et message effacés, notes et
-- envois supprimés ; la ligne anonyme reste pour les statistiques.
create function private.anonymize_expired_leads()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  with expired as (
    update public.leads
    set name = null, whatsapp = null, email = null, locality = null, message = null,
        anonymized_at = now(), updated_at = now()
    where anonymized_at is null and purge_after <= now()
    returning id
  ), notes as (
    delete from public.lead_notes n using expired e where n.lead_id = e.id
  ), queue as (
    delete from public.notification_outbox q using expired e where q.lead_id = e.id
  )
  select count(*) into v_count from expired;
  delete from public.rate_limits where window_start < now() - interval '1 day';
  return v_count;
end;
$$;

revoke all on function private.queue_lead_reminders() from public;
revoke all on function private.anonymize_expired_leads() from public;
