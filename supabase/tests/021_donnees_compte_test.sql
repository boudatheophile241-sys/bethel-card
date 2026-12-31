-- Données du client (ADR 0023) : conservation, export, suppression du compte.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(41);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'admin-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local');
insert into public.organizations (id, slug, name, whatsapp, rccm) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A', '+22670000099', 'BF-OUA-1'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B', '+22670000098', null);
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'admin'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');

-- Un contenu dans chaque table, pour A et pour B.
create function pg_temp.remplir(p_org uuid, p_user uuid, p_code text) returns void language plpgsql as $$
declare v_media uuid := gen_random_uuid(); v_dep uuid := gen_random_uuid(); v_prof uuid := gen_random_uuid();
  v_serv uuid := gen_random_uuid(); v_proj uuid := gen_random_uuid(); v_lead uuid := gen_random_uuid();
  v_page uuid := gen_random_uuid(); v_ver uuid := gen_random_uuid(); v_sup uuid := gen_random_uuid();
begin
  insert into public.subscriptions (organization_id, plan_code, billing_period, status, trial_ends_at, current_period_start, current_period_end) values (p_org, 'business', 'trial', 'trialing', now() + interval '5 days', now(), now() + interval '5 days');
  insert into public.media (id, organization_id, path, mime_type, size_bytes) values (v_media, p_org, 'org/' || p_org || '/photo.webp', 'image/webp', 10);
  update public.organizations set logo_media_id = v_media where id = p_org;
  insert into public.departments (id, organization_id, name) values (v_dep, p_org, 'Technique');
  insert into public.member_profiles (id, organization_id, slug, department_id, first_name, last_name, photo_media_id) values (v_prof, p_org, 'awa', v_dep, 'Awa', 'Test', v_media);
  insert into public.services (id, organization_id, title, responsible_profile_id, media_id) values (v_serv, p_org, 'Forage', v_prof, v_media);
  insert into public.products (organization_id, name, media_id) values (p_org, 'Pompe', v_media);
  insert into public.projects (id, organization_id, title, service_id, cover_media_id) values (v_proj, p_org, 'Puits', v_serv, v_media);
  insert into public.project_media (project_id, media_id, organization_id) values (v_proj, v_media, p_org);
  insert into public.pages (id, organization_id) values (v_page, p_org);
  insert into public.page_drafts (page_id, organization_id, schema_version, theme, blocks) values (v_page, p_org, 1, '{}', '[]');
  insert into public.page_versions (id, page_id, organization_id, version_number, schema_version, theme, blocks) values (v_ver, v_page, p_org, 1, 1, '{}', '[]');
  update public.pages set published_version_id = v_ver where id = v_page;
  insert into public.supports (id, code, organization_id, type, label, status, target_kind, target_profile_id, activated_at) values (v_sup, p_code, p_org, 'card', 'Carte d''Awa', 'active', 'profile_page', v_prof, now());
  insert into public.leads (id, organization_id, service_id, assigned_profile_id, source_support_id, name, whatsapp, message, consent_at, purge_after, created_at)
    values (v_lead, p_org, v_serv, v_prof, v_sup, 'Client Secret', '+22671111111', 'Message confidentiel', now(), now() + interval '9 months', now() - interval '3 months');
  insert into public.lead_notes (lead_id, organization_id, body) values (v_lead, p_org, 'Note interne');
  insert into public.lead_events (lead_id, organization_id, event) values (v_lead, p_org, 'received');
  insert into public.notifications (organization_id, user_id, event, title, lead_id) values (p_org, p_user, 'lead.received', 'Nouvelle demande', v_lead);
  insert into public.notification_outbox (organization_id, lead_id, event, recipient) values (p_org, v_lead, 'lead.received', 'x@test.local');
  insert into public.analytics_events (organization_id, profile_id, support_id, event_type) values (p_org, v_prof, v_sup, 'page_view');
  insert into public.analytics_daily (organization_id, day, page_kind, channel, event_type, count) values (p_org, current_date, 'organization', 'direct', 'page_view', 3);
  insert into public.reports (organization_id, category, message) values (p_org, 'other', 'Signalement');
  insert into public.moderation_actions (organization_id, level, reason) values (p_org, 'warn', 'Motif du test');
  insert into public.verification_requests (organization_id, rccm, document_path) values (p_org, 'BF-OUA-1', 'org/' || p_org || '/rccm.pdf');
  insert into public.support_access_sessions (organization_id, reason) values (p_org, 'Besoin d''aide');
  insert into public.entitlement_overrides (organization_id, key, value, reason) values (p_org, 'max_services', '5', 'test');
  insert into public.content_flags (organization_id, source, source_id, reason, match) values (p_org, 'service', v_serv, 'shortener', 'bit.ly');
end $$;
select pg_temp.remplir('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'AAAAA2');
select pg_temp.remplir('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'BBBBB2');

create function pg_temp.as_user(p_id uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;
-- Lignes d'une entreprise dans chaque table qui porte organization_id.
create function pg_temp.reste(p_org uuid) returns text[] language plpgsql as $$
declare t text; n bigint; r text[] := '{}';
begin
  for t in select c.table_name from information_schema.columns c join information_schema.tables b using (table_schema, table_name)
    where c.table_schema = 'public' and c.column_name = 'organization_id' and b.table_type = 'BASE TABLE' order by 1
  loop
    execute format('select count(*) from public.%I where organization_id = $1', t) into n using p_org;
    if n > 0 then r := r || t; end if;
  end loop;
  return r;
end $$;

-- ------------------------------------------------------------ conservation
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.set_lead_retention('0a000000-0000-0000-0000-00000000000a', 6) $$, '42501', 'forbidden', 'B ne règle pas la conservation de A');
select throws_ok($$ select public.export_my_data('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'forbidden', 'B n''exporte pas les données de A');
select throws_ok($$ select public.request_account_deletion('0a000000-0000-0000-0000-00000000000a', 'Entreprise A') $$, '42501', 'forbidden', 'B ne supprime pas A');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.export_my_data('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'forbidden', 'Un administrateur n''exporte pas tout');
select throws_ok($$ select public.request_account_deletion('0a000000-0000-0000-0000-00000000000a', 'Entreprise A') $$, '42501', 'forbidden', 'Un administrateur ne supprime pas le compte');
select throws_ok($$ select public.set_lead_retention('0a000000-0000-0000-0000-00000000000a', 36) $$, 'P0001', 'invalid_retention', 'Durée hors liste refusée');
select throws_ok($$ update public.organizations set lead_retention_months = 24 where id = '0a000000-0000-0000-0000-00000000000a' $$, '42501', null, 'Pas de modification directe de la durée');
select lives_ok($$ select public.set_lead_retention('0a000000-0000-0000-0000-00000000000a', 6) $$, 'Un administrateur règle la durée');
select is((select purge_after::date from public.leads where organization_id = '0a000000-0000-0000-0000-00000000000a'), (now() - interval '3 months' + interval '6 months')::date, 'La durée s''applique aux demandes déjà reçues');
reset role;
select is((select purge_after::date from public.leads where organization_id = '0b000000-0000-0000-0000-00000000000b'), (now() + interval '9 months')::date, 'Les demandes de B ne changent pas');

-- ------------------------------------------------------------------ export
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
create temp table exp as select public.export_my_data('0a000000-0000-0000-0000-00000000000a') as d;
select is((select d #>> '{demandes,0,message}' from exp), 'Message confidentiel', 'L''export contient les demandes');
select is((select d #>> '{demandes,0,notes,0,texte}' from exp), 'Note interne', 'et leurs notes');
select is((select d #>> '{equipe,0,first_name}' from exp), 'Awa', 'et l''équipe');
select is((select d #>> '{compte,email}' from exp), 'proprietaire-a@test.local', 'et le compte');
select is((select jsonb_array_length(d -> 'demandes') from exp), 1, 'Rien des autres entreprises');
select ok((select d::text not like '%Signalement%' and d::text not like '%Motif du test%' from exp), 'Pas de donnée interne à Bethel Digital');
select is((select count(*)::int from public.audit_log where action = 'organization.data_exported' and organization_id = '0a000000-0000-0000-0000-00000000000a'), 1, 'Export journalisé');

-- ------------------------------------------------- demande et annulation
set local role authenticated;
select throws_ok($$ select public.request_account_deletion('0a000000-0000-0000-0000-00000000000a', 'Autre nom') $$, 'P0001', 'name_mismatch', 'Le nom doit être recopié');
select is(public.request_account_deletion('0a000000-0000-0000-0000-00000000000a', ' entreprise a '), now() + interval '14 days', 'Suppression prévue dans 14 jours');
select throws_ok($$ select public.request_account_deletion('0a000000-0000-0000-0000-00000000000a', 'Entreprise A') $$, 'P0001', 'already_requested', 'Une seule demande à la fois');
select throws_ok($$ update public.account_deletions set execute_after = now() $$, '42501', null, 'Aucune écriture directe');
select throws_ok($$ select count(*) from public.storage_purge $$, '42501', null, 'File des fichiers réservée au serveur');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.account_deletions), 0, 'B ne voit pas la demande de A');
select throws_ok($$ select public.cancel_account_deletion('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'forbidden', 'B n''annule pas la demande de A');
reset role;
select is(private.execute_due_deletions(), 0, 'Rien n''est effacé avant l''échéance');
select is((select name from public.organizations where id = '0a000000-0000-0000-0000-00000000000a'), 'Entreprise A', 'L''entreprise est intacte');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select lives_ok($$ select public.cancel_account_deletion('0a000000-0000-0000-0000-00000000000a') $$, 'Le propriétaire annule');
reset role;
update public.account_deletions set requested_at = now() - interval '20 days', execute_after = now() - interval '1 day';
select is(private.execute_due_deletions(), 0, 'Une demande annulée n''est jamais exécutée');

-- ------------------------------------------------------------- effacement
insert into public.account_deletions (organization_id, requested_at, execute_after) values ('0a000000-0000-0000-0000-00000000000a', now() - interval '15 days', now() - interval '1 minute');
select set_config('request.jwt.claims', '', true);
create temp table avant_b as select pg_temp.reste('0b000000-0000-0000-0000-00000000000b') as t;
select is(private.execute_due_deletions(), 1, 'Suppression exécutée à l''échéance');
select is((select last_error from public.account_deletions where completed_at is not null), null, 'sans erreur');
select is(pg_temp.reste('0a000000-0000-0000-0000-00000000000a'), array['account_deletions', 'audit_log', 'subscriptions', 'support_events', 'supports'], 'Il ne reste que la trace, le journal et les supports désactivés');
select is(pg_temp.reste('0b000000-0000-0000-0000-00000000000b'), (select t from avant_b), 'Aucune donnée de B n''a disparu');
select results_eq($$ select name, slug::text like 'supprimee-%', whatsapp, rccm, status::text, deleted_at is not null from public.organizations where id = '0a000000-0000-0000-0000-00000000000a' $$,
  $$ values ('Entreprise supprimée'::text, true, null::text, null::text, 'deleted'::text, true) $$, 'La ligne de l''entreprise est vidée');
select results_eq($$ select status::text, label, target_profile_id from public.supports where code = 'AAAAA2' $$, $$ values ('disabled'::text, null::text, null::uuid) $$, 'Le support est désactivé, pas remis en circulation');
select is((select count(*)::int from auth.users where id = 'a0000000-0000-0000-0000-000000000001'), 0, 'Le compte du propriétaire est supprimé');
select is((select count(*)::int from auth.users where id = 'a0000000-0000-0000-0000-000000000002'), 1, 'Le compte d''un autre membre est gardé');
select is((select array_agg(bucket || ':' || path order by bucket) from public.storage_purge where path like '%0a000000-0000-0000-0000-00000000000a%'),
  array['private-docs:org/0a000000-0000-0000-0000-00000000000a/rccm.pdf', 'public-media:org/0a000000-0000-0000-0000-00000000000a/photo.webp'], 'Les fichiers sont à retirer du stockage');
select is(public.get_public_page('entreprise-a'), null, 'La page n''existe plus');
select is(private.execute_due_deletions(), 0, 'Pas de seconde exécution');

-- Les verrous sont refermés après l'effacement.
select throws_ok($$ delete from public.page_versions where organization_id = '0b000000-0000-0000-0000-00000000000b' $$, '42501', 'page_versions_immutable', 'Les versions publiées restent protégées');
select throws_ok($$ delete from public.organization_members where user_id = 'b0000000-0000-0000-0000-000000000001' $$, '23514', 'last_owner', 'Le dernier propriétaire reste protégé');

select * from finish();
rollback;
