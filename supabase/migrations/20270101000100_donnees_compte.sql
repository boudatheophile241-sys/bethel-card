-- Données du client : conservation des demandes, export complet et suppression
-- du compte (CLAUDE.md § 3 « Données », ADR 0003 et 0023).
--
-- Suppression : demandée par le propriétaire, exécutée 14 jours plus tard par
-- la tâche horaire, annulable jusque-là. Les données sont réellement effacées.
-- Il reste une ligne d'entreprise vide (« Entreprise supprimée ») pour les
-- supports imprimés, l'historique des activations et le journal.

create table public.account_deletions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  requested_by uuid references auth.users (id) on delete set null,
  requested_at timestamptz not null default now(),
  execute_after timestamptz not null default now() + interval '14 days',
  canceled_at timestamptz,
  completed_at timestamptz,
  last_error text check (char_length(last_error) <= 500),
  check (execute_after > requested_at),
  check (canceled_at is null or completed_at is null)
);
create unique index account_deletions_one_open on public.account_deletions (organization_id)
  where canceled_at is null and completed_at is null;

alter table public.account_deletions enable row level security;
create policy account_deletions_select on public.account_deletions for select to authenticated
  using ((select private.has_org_role(organization_id, '{owner,admin}')) or (select private.is_staff()));
revoke all on public.account_deletions from anon, authenticated;
grant select on public.account_deletions to authenticated;
grant select, insert, update, delete on public.account_deletions to service_role;

-- Fichiers à retirer du stockage. La base ne peut pas supprimer un fichier :
-- l'application vide cette file (clé serveur), à chaque tâche horaire.
create table public.storage_purge (
  bucket text not null check (bucket in ('public-media', 'private-docs')),
  path text not null,
  queued_at timestamptz not null default now(),
  primary key (bucket, path)
);
alter table public.storage_purge enable row level security;
revoke all on public.storage_purge from anon, authenticated;
grant select, insert, update, delete on public.storage_purge to service_role;

-- --------------------------------------------- conservation des demandes
-- Le réglage passe par une fonction : il s'applique aussi aux demandes déjà
-- reçues, ce qu'une simple modification de la colonne ne ferait pas.
-- Un droit par colonne se retire colonne par colonne.
revoke update (lead_retention_months) on public.organizations from authenticated;

create function public.set_lead_retention(p_org uuid, p_months integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_org_role(p_org, '{owner,admin}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_months is null or p_months not in (6, 12, 24) then
    raise exception 'invalid_retention' using errcode = 'P0001';
  end if;
  update public.organizations set lead_retention_months = p_months where id = p_org and deleted_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  update public.leads set purge_after = created_at + make_interval(months => p_months)
  where organization_id = p_org and anonymized_at is null;
  perform private.write_audit('organization.retention_changed', p_org, 'organizations', p_org::text, jsonb_build_object('months', p_months));
end;
$$;

-- -------------------------------------------------------- export complet
-- Construit en base : pas de plafond de lignes, une seule lecture cohérente.
-- N'y figurent pas les éléments internes de Bethel Digital (montants notés,
-- notes, agents, signalements reçus).
create function public.export_my_data(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not private.has_org_role(p_org, '{owner}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'exporte_le', now(),
    'compte', (select to_jsonb(x) from (select u.email, a.first_name, a.last_name, a.phone, a.created_at
      from auth.users u join public.user_accounts a on a.id = u.id where u.id = (select auth.uid())) x),
    'entreprise', (select to_jsonb(o) - 'created_by' - 'verified_by' - 'is_demo' from public.organizations o where o.id = p_org),
    'membres', (select jsonb_agg(jsonb_build_object('email', u.email, 'role', m.role, 'status', m.status, 'depuis', m.created_at) order by m.created_at)
      from public.organization_members m join auth.users u on u.id = m.user_id where m.organization_id = p_org),
    'departements', (select jsonb_agg(to_jsonb(d) - 'organization_id' order by d.position) from public.departments d where d.organization_id = p_org),
    'equipe', (select jsonb_agg(to_jsonb(p) - 'organization_id' - 'user_id' order by p.position) from public.member_profiles p where p.organization_id = p_org),
    'services', (select jsonb_agg(to_jsonb(s) - 'organization_id' order by s.position) from public.services s where s.organization_id = p_org),
    'produits', (select jsonb_agg(to_jsonb(p) - 'organization_id' order by p.position) from public.products p where p.organization_id = p_org),
    'realisations', (select jsonb_agg((to_jsonb(p) - 'organization_id') || jsonb_build_object('images',
        (select coalesce(jsonb_agg(pm.media_id order by pm.position), '[]'::jsonb) from public.project_media pm where pm.project_id = p.id)) order by p.position)
      from public.projects p where p.organization_id = p_org),
    'images', (select jsonb_agg(jsonb_build_object('id', m.id, 'chemin', m.path, 'description', m.alt, 'ajoutee_le', m.created_at) order by m.created_at)
      from public.media m where m.organization_id = p_org and m.deleted_at is null),
    'page', (select jsonb_build_object('brouillon', (select to_jsonb(d) - 'organization_id' - 'updated_by' from public.page_drafts d where d.page_id = g.id),
        'en_ligne', (select to_jsonb(pv) - 'organization_id' - 'published_by' from public.page_versions pv where pv.id = g.published_version_id))
      from public.pages g where g.organization_id = p_org and g.kind = 'organization'),
    'demandes', (select jsonb_agg((to_jsonb(l) - 'organization_id') || jsonb_build_object('notes',
        (select coalesce(jsonb_agg(jsonb_build_object('texte', n.body, 'le', n.created_at) order by n.created_at), '[]'::jsonb) from public.lead_notes n where n.lead_id = l.id)) order by l.created_at)
      from public.leads l where l.organization_id = p_org),
    'supports', (select jsonb_agg(jsonb_build_object('code', s.code, 'type', s.type, 'nom', s.label, 'etat', s.status, 'destination', s.target_kind, 'active_le', s.activated_at) order by s.activated_at)
      from public.supports s where s.organization_id = p_org),
    'abonnement', (select jsonb_agg(jsonb_build_object('offre', s.plan_code, 'periode', s.billing_period, 'etat', s.status, 'fin_essai', s.trial_ends_at, 'debut', s.current_period_start, 'fin', s.current_period_end))
      from public.subscriptions s where s.organization_id = p_org),
    'statistiques_par_jour', (select jsonb_agg(to_jsonb(a) - 'organization_id' order by a.day) from public.analytics_daily a where a.organization_id = p_org),
    'verifications', (select jsonb_agg(jsonb_build_object('rccm', r.rccm, 'ifu', r.ifu, 'etat', r.status, 'motif', r.reason, 'demandee_le', r.created_at) order by r.created_at)
      from public.verification_requests r where r.organization_id = p_org)
  ) into v;
  perform private.write_audit('organization.data_exported', p_org, 'organizations', p_org::text);
  return v;
end;
$$;

-- --------------------------------------------------- demande de suppression
create function public.request_account_deletion(p_org uuid, p_confirm text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_at timestamptz;
begin
  if not private.has_org_role(p_org, '{owner}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select name into v_name from public.organizations where id = p_org and deleted_at is null for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  if lower(trim(coalesce(p_confirm, ''))) <> lower(trim(v_name)) then
    raise exception 'name_mismatch' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.account_deletions where organization_id = p_org and canceled_at is null and completed_at is null) then
    raise exception 'already_requested' using errcode = 'P0001';
  end if;
  insert into public.account_deletions (organization_id, requested_by) values (p_org, (select auth.uid()))
  returning execute_after into v_at;
  perform private.write_audit('organization.deletion_requested', p_org, 'organizations', p_org::text, jsonb_build_object('execute_after', v_at));
  return v_at;
end;
$$;

create function public.cancel_account_deletion(p_org uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_org_role(p_org, '{owner}') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.account_deletions set canceled_at = now()
  where organization_id = p_org and canceled_at is null and completed_at is null;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  perform private.write_audit('organization.deletion_canceled', p_org, 'organizations', p_org::text);
end;
$$;

revoke all on function public.set_lead_retention(uuid, integer) from public, anon;
revoke all on function public.export_my_data(uuid) from public, anon;
revoke all on function public.request_account_deletion(uuid, text) from public, anon;
revoke all on function public.cancel_account_deletion(uuid) from public, anon;
grant execute on function public.set_lead_retention(uuid, integer) to authenticated;
grant execute on function public.export_my_data(uuid) to authenticated;
grant execute on function public.request_account_deletion(uuid, text) to authenticated;
grant execute on function public.cancel_account_deletion(uuid) to authenticated;

-- ------------------------------------------------------------- effacement
-- Deux verrous s'ouvrent pour le seul effacement, le temps de la transaction :
-- versions publiées et dernier propriétaire. Aucun client ne peut poser ce
-- réglage (set_config n'est pas exposé par l'API).
create or replace function private.page_versions_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('bethel.erasing', true) = 'on' then
    return old;
  end if;
  raise exception 'page_versions_immutable' using errcode = '42501';
end;
$$;

create or replace function private.protect_last_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('bethel.erasing', true) = 'on' then
    return old;
  end if;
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

create function private.erase_organization(p_org uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  perform 1 from public.organizations where id = p_org and deleted_at is null for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  select user_id into v_owner from public.organization_members where organization_id = p_org and role = 'owner' and status = 'active';
  perform set_config('bethel.erasing', 'on', true);
  perform set_config('bethel.analytics_purge', 'on', true);

  insert into public.storage_purge (bucket, path)
    select bucket, path from public.media where organization_id = p_org
    union select 'private-docs', document_path from public.verification_requests where organization_id = p_org and document_path is not null
  on conflict do nothing;

  -- Statistiques d'abord : effacer une fiche tenterait sinon de les modifier.
  delete from public.analytics_events where organization_id = p_org;
  delete from public.analytics_daily where organization_id = p_org;

  -- Demandes de clients, avec leurs notes, historiques, alertes et envois.
  delete from public.notification_outbox where organization_id = p_org;
  delete from public.notifications where organization_id = p_org;
  delete from public.leads where organization_id = p_org;

  -- Page du Studio.
  update public.pages set published_version_id = null where organization_id = p_org;
  delete from public.page_versions where organization_id = p_org;
  delete from public.page_drafts where organization_id = p_org;
  delete from public.pages where organization_id = p_org;

  -- Supports : jamais supprimés ni remis en circulation. Un code imprimé
  -- affiche « page indisponible » et ne peut pas être repris par un tiers.
  insert into public.support_events (support_id, organization_id, event, actor_kind)
    select id, p_org, 'disabled', 'system' from public.supports where organization_id = p_org and status = 'active';
  update public.supports set status = 'disabled', label = null, target_kind = 'organization_page', target_profile_id = null
  where organization_id = p_org;

  delete from public.organization_members where organization_id = p_org;
  delete from public.projects where organization_id = p_org;
  delete from public.products where organization_id = p_org;
  delete from public.services where organization_id = p_org;
  delete from public.member_profiles where organization_id = p_org;
  delete from public.departments where organization_id = p_org;

  delete from public.moderation_actions where organization_id = p_org;
  delete from public.content_flags where organization_id = p_org;
  delete from public.reports where organization_id = p_org;
  delete from public.verification_requests where organization_id = p_org;
  delete from public.support_access_sessions where organization_id = p_org;
  delete from public.entitlement_overrides where organization_id = p_org;

  update public.organizations set
    slug = 'supprimee-' || substr(replace(p_org::text, '-', ''), 1, 20), name = 'Entreprise supprimée',
    sector = null, tagline = null, description = null, about = null, logo_media_id = null, cover_media_id = null,
    whatsapp = null, phone = null, extra_phones = '{}', email = null, website_url = null, address = null, city = null,
    service_area = null, directions_url = null, opening_hours = null, key_figures = '[]'::jsonb, settings = '{}'::jsonb,
    rccm = null, ifu = null, verification_status = 'none', verified_at = null, verified_by = null, showcase_opt_in = false,
    created_by = null, status = 'deleted', deleted_at = now()
  where id = p_org;
  delete from public.media where organization_id = p_org;
  delete from public.content_flags where organization_id = p_org;

  -- Historique des activations gardé (suivi des encaissements), abonnement clos.
  update public.subscriptions set status = 'canceled' where organization_id = p_org;

  -- Le compte du propriétaire disparaît s'il ne sert à rien d'autre.
  if v_owner is not null
     and not exists (select 1 from public.organization_members where user_id = v_owner)
     and not exists (select 1 from public.staff_members where user_id = v_owner) then
    delete from auth.users where id = v_owner;
  end if;

  update public.account_deletions set completed_at = now(), last_error = null
  where organization_id = p_org and canceled_at is null and completed_at is null;
  perform private.write_audit('organization.erased', p_org, 'organizations', p_org::text);
  perform set_config('bethel.erasing', 'off', true);
  perform set_config('bethel.analytics_purge', 'off', true);
end;
$$;

-- Un échec n'arrête ni les autres suppressions ni les autres tâches : il est
-- noté et retenté à l'heure suivante.
create function private.execute_due_deletions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
  v_done integer := 0;
begin
  for d in
    select id, organization_id from public.account_deletions
    where canceled_at is null and completed_at is null and execute_after <= now()
    order by execute_after limit 20
  loop
    begin
      perform private.erase_organization(d.organization_id);
      v_done := v_done + 1;
    exception when others then
      update public.account_deletions set last_error = left(sqlerrm, 500) where id = d.id;
    end;
  end loop;
  return v_done;
end;
$$;

revoke all on function private.erase_organization(uuid) from public;
revoke all on function private.execute_due_deletions() from public;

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
  v_subscriptions integer := private.refresh_subscription_statuses();
  v_erased integer := private.execute_due_deletions();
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
  return jsonb_build_object(
    'reminders', v_reminders, 'anonymized', v_anonymized, 'aggregated_rows', v_aggregated,
    'subscriptions_updated', v_subscriptions, 'accounts_erased', v_erased, 'delivery_called', v_called
  );
end;
$$;
