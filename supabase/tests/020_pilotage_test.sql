-- Pilotage, journal, équipe et mode support (étape 6c, ADR 0007 et 0022) :
-- aucun agent ne lit une demande hors session, chaque lecture est journalisée
-- et visible du client, la console ne donne que des nombres.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(56);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'editeur-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('d0000000-0000-0000-0000-000000000001', 'operations@test.local'),
  ('d0000000-0000-0000-0000-000000000002', 'support@test.local'),
  ('d0000000-0000-0000-0000-000000000003', 'moderateur@test.local'),
  ('d0000000-0000-0000-0000-000000000004', 'super@test.local'),
  ('d0000000-0000-0000-0000-000000000005', 'nouveau@test.local'),
  ('d0000000-0000-0000-0000-000000000006', 'nonconfirme@test.local');
update public.user_accounts set email_verified_at = now() where id = 'd0000000-0000-0000-0000-000000000005';
insert into public.staff_members (user_id, role) values
  ('d0000000-0000-0000-0000-000000000001', 'operations'),
  ('d0000000-0000-0000-0000-000000000002', 'support'),
  ('d0000000-0000-0000-0000-000000000003', 'moderator'),
  ('d0000000-0000-0000-0000-000000000004', 'super_admin');
insert into public.organizations (id, slug, name, whatsapp) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A', '+22670000099'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B', '+22670000098');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'editor'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');
insert into public.leads (id, organization_id, name, whatsapp, message, status, consent_at, purge_after) values
  ('0a000000-0000-0000-0000-0000000000e1', '0a000000-0000-0000-0000-00000000000a', 'Client Secret', '+22671111111', 'Message confidentiel', 'new', now(), now() + interval '1 year'),
  ('0a000000-0000-0000-0000-0000000000e2', '0a000000-0000-0000-0000-00000000000a', 'Client Deux', '+22671111112', 'Autre message', 'converted', now(), now() + interval '1 year'),
  ('0b000000-0000-0000-0000-0000000000e1', '0b000000-0000-0000-0000-00000000000b', 'Client de B', '+22671111113', 'Message de B', 'new', now(), now() + interval '1 year');
insert into public.lead_notes (lead_id, organization_id, body) values
  ('0a000000-0000-0000-0000-0000000000e1', '0a000000-0000-0000-0000-00000000000a', 'Note interne privée');

create function pg_temp.as_user(p_id uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

-- --------------------------------------------- aucun accès hors session
select pg_temp.as_user('d0000000-0000-0000-0000-000000000004');
set local role authenticated;
select is((select count(*) from public.leads)::int, 0, 'Même le super-administrateur ne lit aucune demande en direct');
select throws_ok($$ select public.support_list_leads('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'no_support_session', 'Pas de liste sans accès ouvert par le client');
select throws_ok($$ select public.support_read_lead('0a000000-0000-0000-0000-00000000000a', '0a000000-0000-0000-0000-0000000000e1') $$, '42501', 'no_support_session', 'Pas de lecture sans accès ouvert par le client');
select throws_ok($$ select public.open_support_access('0a000000-0000-0000-0000-00000000000a', 'Je veux voir') $$, '42501', 'forbidden', 'L''équipe ne peut pas ouvrir l''accès elle-même');
select throws_ok($$ insert into public.support_access_sessions (organization_id, reason) values ('0a000000-0000-0000-0000-00000000000a', 'Contournement') $$, '42501', null, 'Aucune écriture directe d''un accès');

-- ------------------------------------------------- le client ouvre l'accès
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002', 'aal1');
select throws_ok($$ select public.open_support_access('0a000000-0000-0000-0000-00000000000a', 'Besoin d''aide') $$, '42501', 'forbidden', 'Un éditeur ne peut pas ouvrir l''accès');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$ select public.open_support_access('0a000000-0000-0000-0000-00000000000a', 'Besoin d''aide') $$, '42501', 'forbidden', 'B n''ouvre pas l''accès de A');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$ select public.open_support_access('0a000000-0000-0000-0000-00000000000a', ' ab ') $$, 'P0001', 'invalid_reason', 'Motif obligatoire');
select is(public.open_support_access('0a000000-0000-0000-0000-00000000000a', 'Une demande manque'), now() + interval '2 hours', 'Accès ouvert pour 2 heures');
select throws_ok($$ select public.open_support_access('0a000000-0000-0000-0000-00000000000a', 'Encore une fois') $$, 'P0001', 'already_open', 'Un seul accès à la fois');

-- ------------------------------------------------- lectures pendant l'accès
select pg_temp.as_user('d0000000-0000-0000-0000-000000000002', 'aal1');
select throws_ok($$ select public.support_list_leads('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'forbidden', 'Double authentification exigée');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.support_list_leads('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'forbidden', 'Le rôle « opérations » ne lit pas les demandes');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000003');
select throws_ok($$ select public.support_read_lead('0a000000-0000-0000-0000-00000000000a', '0a000000-0000-0000-0000-0000000000e1') $$, '42501', 'forbidden', 'Un modérateur non plus');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.support_list_leads('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'forbidden', 'Une autre entreprise non plus');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000002');
select is(jsonb_array_length(public.support_list_leads('0a000000-0000-0000-0000-00000000000a') -> 'leads'), 2, 'Le support voit la liste de A');
select is(public.support_read_lead('0a000000-0000-0000-0000-00000000000a', '0a000000-0000-0000-0000-0000000000e1') ->> 'message', 'Message confidentiel', 'Le support lit une demande');
select ok(public.support_read_lead('0a000000-0000-0000-0000-00000000000a', '0a000000-0000-0000-0000-0000000000e1')::text !~ 'Note interne', 'Les notes internes ne sont pas montrées');
select throws_ok($$ select public.support_read_lead('0a000000-0000-0000-0000-00000000000a', '0b000000-0000-0000-0000-0000000000e1') $$, 'P0001', 'not_found', 'L''accès de A n''ouvre pas les demandes de B');
select throws_ok($$ select public.support_list_leads('0b000000-0000-0000-0000-00000000000b') $$, '42501', 'no_support_session', 'B reste fermée');
select is((select count(*) from public.leads)::int, 0, 'Aucune lecture directe, même pendant l''accès : tout passe par le journal');
select is(jsonb_path_query_array(public.admin_support_sessions(), '$[*] ? (@.org_name == "Entreprise A")') -> 0 ->> 'reason', 'Une demande manque', 'L''accès ouvert apparaît dans la console');
reset role;
select is((select count(*) from public.audit_log where organization_id = '0a000000-0000-0000-0000-00000000000a' and action = 'support_mode.lead_viewed' and actor_kind = 'staff'
  and actor_user_id = 'd0000000-0000-0000-0000-000000000002' and target_id = '0a000000-0000-0000-0000-0000000000e1')::int, 2, 'Chaque lecture d''une demande est journalisée, avec l''agent');
select is((select count(*) from public.audit_log where organization_id = '0a000000-0000-0000-0000-00000000000a' and action = 'support_mode.leads_listed')::int, 1, 'La lecture de la liste aussi');
select ok(not exists (select 1 from public.audit_log where organization_id = '0a000000-0000-0000-0000-00000000000a' and metadata::text ~ 'Secret|confidentiel|2267111'), 'Aucune donnée du prospect dans le journal');

-- ------------------------------------------------- ce que voit le client
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001', 'aal1');
set local role authenticated;
select is(jsonb_array_length(public.get_my_support_access('0a000000-0000-0000-0000-00000000000a') -> 'sessions' -> 0 -> 'reads'), 3, 'Le client voit les 3 lectures');
select ok(public.get_my_support_access('0a000000-0000-0000-0000-00000000000a')::text !~ 'support@test.local|d0000000', 'Sans l''identité de l''agent');
select is((select count(*) from public.audit_log where actor_kind = 'staff')::int, 0, 'Le propriétaire ne lit pas les lignes internes de l''équipe');
select is((select count(*) from public.audit_log where action = 'support_mode.opened')::int, 1, 'Il lit les lignes de son entreprise');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$ select public.get_my_support_access('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'forbidden', 'B ne voit pas les accès de A');
select is((select count(*) from public.support_access_sessions)::int, 0, 'Ni par lecture directe');
select throws_ok($$ select public.close_support_access('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'forbidden', 'B ne ferme pas l''accès de A');

-- ----------------------------------------------------- fermeture, expiration
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001', 'aal1');
select lives_ok($$ select public.close_support_access('0a000000-0000-0000-0000-00000000000a') $$, 'Le client ferme l''accès');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.support_read_lead('0a000000-0000-0000-0000-00000000000a', '0a000000-0000-0000-0000-0000000000e1') $$, '42501', 'no_support_session', 'Accès fermé : refus immédiat');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001', 'aal1');
select lives_ok($$ select public.open_support_access('0a000000-0000-0000-0000-00000000000a', 'Deuxième aide') $$, 'Un nouvel accès est possible ensuite');
reset role;
update public.support_access_sessions set started_at = now() - interval '3 hours', expires_at = now() - interval '1 hour'
  where organization_id = '0a000000-0000-0000-0000-00000000000a' and closed_at is null;
select pg_temp.as_user('d0000000-0000-0000-0000-000000000002');
set local role authenticated;
select throws_ok($$ select public.support_list_leads('0a000000-0000-0000-0000-00000000000a') $$, '42501', 'no_support_session', 'Accès expiré : refus');

-- ------------------------------------------------------- console : nombres
select ok((public.admin_dashboard() ->> 'organizations')::int >= 2, 'Vue générale lisible par toute l''équipe');
select ok((public.admin_lead_volumes(30) ->> 'total')::int >= 3, 'Volume de demandes');
select is(jsonb_path_query_array(public.admin_lead_volumes(30) -> 'by_org', '$[*] ? (@.name == "Entreprise A" && @.count == 2)') -> 0 ->> 'converted', '1', 'Volume par entreprise');
select is(jsonb_array_length(public.admin_lead_volumes(7) -> 'by_day'), 7, 'Un nombre par jour');
select ok(public.admin_lead_volumes(30)::text !~ 'Client Secret|confidentiel|2267111', 'Aucun contenu ni coordonnée dans les volumes');
select ok((public.admin_platform_stats(30) -> 'totals' ->> 'leads')::int >= 3, 'Statistiques de la plateforme');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.admin_dashboard() $$, '42501', 'forbidden', 'Un client n''ouvre pas la vue générale');
select throws_ok($$ select public.admin_lead_volumes(30) $$, '42501', 'forbidden', 'Ni les volumes');
select throws_ok($$ select public.admin_platform_stats(30) $$, '42501', 'forbidden', 'Ni les statistiques de la plateforme');

-- -------------------------------------------------------- journal, équipe
select pg_temp.as_user('d0000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.admin_audit_log() $$, '42501', 'forbidden', 'Journal réservé au super-administrateur');
select throws_ok($$ select public.add_staff_member('nouveau@test.local', 'support') $$, '42501', 'forbidden', 'Équipe réservée au super-administrateur');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000004', 'aal1');
select throws_ok($$ select public.add_staff_member('nouveau@test.local', 'support') $$, '42501', 'forbidden', 'Avec double authentification seulement');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000004');
select is(jsonb_array_length(public.admin_audit_log('support_mode', '0a000000-0000-0000-0000-00000000000a')), 6, 'Journal filtré par famille et par entreprise');
select throws_ok($$ select public.add_staff_member('nonconfirme@test.local', 'support') $$, 'P0001', 'account_not_found', 'Adresse non confirmée : refus');
select lives_ok($$ select public.add_staff_member(' Nouveau@test.local ', 'support') $$, 'Ajout d''un agent');
select throws_ok($$ select public.add_staff_member('nouveau@test.local', 'support') $$, 'P0001', 'already_member', 'Pas deux fois');
select throws_ok($$ select public.update_staff_member('d0000000-0000-0000-0000-000000000004', 'support', true) $$, 'P0001', 'own_access', 'On ne modifie pas son propre accès');
select lives_ok($$ select public.update_staff_member('d0000000-0000-0000-0000-000000000005', 'moderator', false) $$, 'Changement de rôle et retrait de l''accès');
select is(jsonb_array_length(public.admin_audit_log('staff')) >= 2, true, 'Changements d''équipe au journal');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000005');
select throws_ok($$ select public.admin_dashboard() $$, '42501', 'forbidden', 'Agent désactivé : plus aucun accès');
reset role;
select is((select count(*) from public.audit_log where action in ('staff.granted', 'staff.updated') and target_id = 'd0000000-0000-0000-0000-000000000005')::int, 2, 'Ajout et modification journalisés');

select * from finish();
rollback;
