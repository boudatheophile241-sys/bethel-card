-- Suivi des demandes (étape 5b) : notifications et file d'envoi remplies à la
-- réception, envoi réservé au serveur, statuts et notes selon l'offre,
-- isolation, relance à 24 h, effacement en fin de conservation, export.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(31);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'Proprietaire-A@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'admin-a@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'membre-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('c0000000-0000-0000-0000-000000000001', 'proprietaire-c@test.local'),
  ('d0000000-0000-0000-0000-000000000001', 'staff@test.local');

insert into public.organizations (id, slug, name, whatsapp) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A', '+22670000001'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B', '+22670000002'),
  ('0c000000-0000-0000-0000-00000000000c', 'entreprise-c', 'Entreprise C', '+22670000003');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'admin'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'member'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner'),
  ('0c000000-0000-0000-0000-00000000000c', 'c0000000-0000-0000-0000-000000000001', 'owner');
insert into public.staff_members (user_id, role) values ('d0000000-0000-0000-0000-000000000001', 'super_admin');
-- A : Business. B : Starter. C : sans abonnement (offre minimale, lecture seule).
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '3 days', now() + interval '27 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'starter', 'monthly', 'active', now() - interval '3 days', now() + interval '27 days');

insert into public.member_profiles (id, organization_id, slug, first_name, last_name, email, publication_status, receives_leads) values
  ('0a000000-0000-0000-0000-0000000000f1', '0a000000-0000-0000-0000-00000000000a', 'awa', 'Awa', 'Traoré', 'awa@test.local', 'published', true),
  ('0b000000-0000-0000-0000-0000000000f1', '0b000000-0000-0000-0000-00000000000b', 'ali', 'Ali', 'Sawadogo', null, 'published', true);
insert into public.services (id, organization_id, title, publication_status) values
  ('0a000000-0000-0000-0000-0000000000a1', '0a000000-0000-0000-0000-00000000000a', 'Forage', 'published');

-- Demandes (insérées directement : le déclencheur de réception s'applique comme
-- pour submit_lead).
insert into public.leads (id, organization_id, service_id, assigned_profile_id, name, whatsapp, message, consent_at, purge_after) values
  ('1a000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-00000000000a', '0a000000-0000-0000-0000-0000000000a1',
   '0a000000-0000-0000-0000-0000000000f1', 'Jean', '+22676000001', 'Forage', now(), now() + interval '12 months'),
  ('1a000000-0000-0000-0000-000000000002', '0a000000-0000-0000-0000-00000000000a', null, null, 'Marie', '+22676000002', 'Solaire', now(), now() + interval '12 months'),
  ('1a000000-0000-0000-0000-000000000003', '0a000000-0000-0000-0000-00000000000a', null, null, 'Paul', '+22676000003', 'Pompe', now(), now() + interval '12 months'),
  ('1b000000-0000-0000-0000-000000000001', '0b000000-0000-0000-0000-00000000000b', null, null, 'Awa', '+22676000004', 'Kit', now(), now() + interval '12 months'),
  ('1c000000-0000-0000-0000-000000000001', '0c000000-0000-0000-0000-00000000000c', null, null, 'Issa', '+22676000005', 'Devis', now(), now() + interval '12 months');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

-- ------------------------------------------------------------- réception
select is(
  (select array_agg(recipient order by recipient) from public.notification_outbox where lead_id = '1a000000-0000-0000-0000-000000000001'),
  array['admin-a@test.local', 'awa@test.local', 'proprietaire-a@test.local'],
  'Business : e-mail au propriétaire, à l''administrateur et au responsable du service (adresses en minuscules, sans doublon)');
select is(
  (select array_agg(recipient) from public.notification_outbox where lead_id = '1b000000-0000-0000-0000-000000000001'),
  array['proprietaire-b@test.local'], 'Starter : e-mail à l''entreprise (propriétaire)');
select is((select count(*)::int from public.notification_outbox where lead_id = '1c000000-0000-0000-0000-000000000001'), 0,
  'Offre minimale : aucune notification');
select is((select count(*)::int from public.notifications where lead_id = '1a000000-0000-0000-0000-000000000001'), 2,
  'Notification dans l''espace pour chaque gestionnaire, pas pour un simple membre');
select is((select body from public.notifications where lead_id = '1a000000-0000-0000-0000-000000000001' limit 1), 'Forage',
  'La notification ne contient que le service, aucune donnée du client');

-- -------------------------------------------------------------- isolation
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.notifications), 3, 'Propriétaire de A : ses 3 notifications seulement');
select throws_ok($$ select * from public.notification_outbox $$, '42501', null, 'File d''envoi illisible pour les utilisateurs');
select throws_ok($$ select * from public.claim_notifications(10) $$, '42501', null, 'Envoi réservé au serveur');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
select is((select count(*)::int from public.notifications), 0, 'Simple membre : aucune notification');
reset role;

-- ------------------------------------------------------- envoi (serveur)
set local role service_role;
select is(
  (select count(*)::int from public.claim_notifications(100) where lead_name is not null and org_name is not null),
  8, 'Le serveur réserve les 8 e-mails en attente, avec la demande et l''entreprise');
select is((select count(*)::int from public.claim_notifications(100)), 0, 'Lot réservé : pas repris par un envoi concurrent');
select public.complete_notification(id, 'sent') from public.notification_outbox where lead_id = '1b000000-0000-0000-0000-000000000001';
reset role;
select is((select status from public.notification_outbox where lead_id = '1b000000-0000-0000-0000-000000000001'), 'sent', 'Envoi confirmé');
update public.notification_outbox set attempts = 5 where recipient = 'awa@test.local';
set local role service_role;
select public.complete_notification(id, 'retry', 'refus du fournisseur') from public.notification_outbox where recipient = 'awa@test.local';
reset role;
select is((select status from public.notification_outbox where recipient = 'awa@test.local'), 'failed', 'Abandon après 5 tentatives');

-- ------------------------------------------------------------ suivi
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
select lives_ok($$ select public.set_lead_status('1a000000-0000-0000-0000-000000000001', 'converted') $$, 'Business : l''administrateur change le statut');
select lives_ok($$ select public.add_lead_note('1a000000-0000-0000-0000-000000000001', '  Rappeler lundi  ') $$, 'Business : note ajoutée');
select throws_ok($$ select public.assign_lead('1a000000-0000-0000-0000-000000000001', '0b000000-0000-0000-0000-0000000000f1') $$,
  'P0001', 'invalid_profile', 'Réattribution à la fiche d''une autre entreprise refusée');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.set_lead_status('1b000000-0000-0000-0000-000000000001', 'in_progress') $$,
  'P0001', 'entitlement_required:lead_inbox', 'Starter : pas de statuts');
select throws_ok($$ select public.add_lead_note('1b000000-0000-0000-0000-000000000001', 'x') $$,
  'P0001', 'entitlement_required:lead_inbox', 'Starter : pas de notes');
select lives_ok($$ select public.mark_lead_responded('1b000000-0000-0000-0000-000000000001') $$, 'Starter : réponse enregistrée');
select throws_ok($$ select public.set_lead_status('1a000000-0000-0000-0000-000000000002', 'lost') $$,
  'P0001', 'not_found', 'Propriétaire de B : la demande de A est introuvable');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
select throws_ok($$ select public.mark_lead_responded('1a000000-0000-0000-0000-000000000002') $$,
  'P0001', 'not_found', 'Simple membre de A : pas d''accès aux demandes');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.mark_lead_responded('1a000000-0000-0000-0000-000000000002') $$,
  'P0001', 'not_found', 'Équipe Bethel Digital : pas d''accès (ADR 0007)');
select pg_temp.as_user('c0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.mark_lead_responded('1c000000-0000-0000-0000-000000000001') $$,
  'P0001', 'entitlement_required:lead_inbox', 'Offre expirée : demandes en lecture seule');
select lives_ok($$ select public.log_lead_export('0c000000-0000-0000-0000-00000000000c', 1) $$, 'Offre expirée : export toujours permis');
reset role;

select is(
  (select jsonb_build_object('status', status, 'reponse', first_response_at is not null, 'conversion', converted_at is not null)
   from public.leads where id = '1a000000-0000-0000-0000-000000000001'),
  '{"status": "converted", "reponse": true, "conversion": true}'::jsonb,
  'Statut « converti » : dates de première réponse et de conversion posées');
select is((select array_agg(event order by id) from public.lead_events where lead_id = '1a000000-0000-0000-0000-000000000001'),
  array['notified', 'status_changed', 'note_added'], 'Historique : notifiée, statut changé, note ajoutée');

-- ------------------------------------------------------- relance à 24 h
update public.leads set created_at = now() - interval '25 hours'
where id in ('1a000000-0000-0000-0000-000000000002', '1a000000-0000-0000-0000-000000000003', '1b000000-0000-0000-0000-000000000001');
update public.leads set first_response_at = now() where id = '1a000000-0000-0000-0000-000000000003';
select is(private.queue_lead_reminders(), 1,
  'Relance : seule la demande Business sans réponse depuis 24 h (pas celle qui a eu une réponse, pas le Starter)');
select is(private.queue_lead_reminders(), 0, 'Une seule relance par demande');
select is(
  (select count(*)::int from public.notification_outbox where event = 'lead.reminder_24h' and lead_id = '1a000000-0000-0000-0000-000000000002'), 2,
  'Relance envoyée aux gestionnaires de A');

-- ------------------------------------------------- fin de conservation
update public.leads set purge_after = now() - interval '1 minute' where id = '1a000000-0000-0000-0000-000000000001';
select is(private.anonymize_expired_leads(), 1, 'Une demande arrivée en fin de conservation est anonymisée');
select is(
  (select jsonb_build_object('nom', name, 'message', message,
     'notes', (select count(*) from public.lead_notes where lead_id = l.id),
     'envois', (select count(*) from public.notification_outbox where lead_id = l.id))
   from public.leads l where id = '1a000000-0000-0000-0000-000000000001'),
  '{"nom": null, "message": null, "notes": 0, "envois": 0}'::jsonb,
  'Coordonnées, message, notes et envois effacés ; la ligne anonyme reste');

select * from finish();
rollback;
