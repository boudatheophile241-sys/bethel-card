-- Demandes (étape 5a) : envoi réservé au serveur, refus métier, routage au
-- responsable, isolation entre entreprises, aucun accès de l'équipe Bethel
-- Digital, limitation de débit.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(22);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'membre-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('c0000000-0000-0000-0000-000000000001', 'proprietaire-c@test.local'),
  ('d0000000-0000-0000-0000-000000000001', 'staff@test.local');
-- Adresses confirmées : A et B. C ne l'a pas confirmée.
update public.user_accounts set email_verified_at = now()
where id in ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001');

insert into public.organizations (id, slug, name, whatsapp, lead_retention_months) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A', '+22670000001', 6),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B', '+22670000002', 12),
  ('0c000000-0000-0000-0000-00000000000c', 'entreprise-c', 'Entreprise C', '+22670000003', 12);
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'member'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner'),
  ('0c000000-0000-0000-0000-00000000000c', 'c0000000-0000-0000-0000-000000000001', 'owner');
insert into public.staff_members (user_id, role) values ('d0000000-0000-0000-0000-000000000001', 'super_admin');
-- A : Business (routage). B : Starter. C : Business, adresse non confirmée.
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'starter', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days'),
  ('0c000000-0000-0000-0000-00000000000c', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');

-- A : un responsable (Awa) pour le service Forage ; un service en brouillon.
insert into public.member_profiles (id, organization_id, slug, first_name, last_name, whatsapp, publication_status, receives_leads) values
  ('0a000000-0000-0000-0000-0000000000f1', '0a000000-0000-0000-0000-00000000000a', 'awa', 'Awa', 'Traoré', '+22670000011', 'published', true);
insert into public.services (id, organization_id, title, publication_status, responsible_profile_id) values
  ('0a000000-0000-0000-0000-0000000000a1', '0a000000-0000-0000-0000-00000000000a', 'Forage', 'published', '0a000000-0000-0000-0000-0000000000f1'),
  ('0a000000-0000-0000-0000-0000000000a2', '0a000000-0000-0000-0000-00000000000a', 'Brouillon', 'draft', null),
  ('0b000000-0000-0000-0000-0000000000b1', '0b000000-0000-0000-0000-00000000000b', 'Solaire', 'published', null);
insert into public.member_profiles (id, organization_id, slug, first_name, last_name, whatsapp, publication_status, receives_leads) values
  ('0b000000-0000-0000-0000-0000000000f1', '0b000000-0000-0000-0000-00000000000b', 'ali', 'Ali', 'Sawadogo', '+22670000021', 'published', true);
update public.services set responsible_profile_id = '0b000000-0000-0000-0000-0000000000f1' where id = '0b000000-0000-0000-0000-0000000000b1';
insert into public.supports (id, code, type, organization_id, status) values
  ('5a000000-0000-0000-0000-000000000001', 'AAAA22', 'card', '0a000000-0000-0000-0000-00000000000a', 'active');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

-- -------------------------------------------- aucun accès direct du public
set local role anon;
select throws_ok($$ select public.submit_lead('entreprise-a', null, null, 'Jean', '+22676000000', null, null, 'Bonjour', true) $$,
  '42501', null, 'Visiteur : la fonction d''envoi est réservée au serveur');
select throws_ok($$ insert into public.leads (organization_id, name, whatsapp, message, consent_at, purge_after)
  values ('0a000000-0000-0000-0000-00000000000a', 'Jean', '+22676000000', 'x', now(), now()) $$,
  '42501', null, 'Visiteur : pas d''écriture directe dans les demandes');
select throws_ok($$ select public.rate_limit_hit('cle-de-test-0000000', 5, 60) $$, '42501', null, 'Visiteur : pas d''accès à la limitation de débit');
reset role;

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.submit_lead('entreprise-a', null, null, 'Jean', '+22676000000', null, null, 'Bonjour', true) $$,
  '42501', null, 'Utilisateur connecté : la fonction d''envoi est réservée au serveur');
reset role;

-- ------------------------------------------------------- envoi (serveur)
set local role service_role;
select is(
  (public.submit_lead('entreprise-a', '0a000000-0000-0000-0000-0000000000a1', 'aaaa22', '  Jean Kaboré ', '+22676000000', 'Jean@Exemple.BF', 'Koudougou', 'Forage pour une maison', true) ->> 'whatsapp'),
  '+22670000011', 'Business : la demande va au responsable du service (lien WhatsApp vers Awa)');
select public.submit_lead('entreprise-a', null, null, 'Marie', '+22676000001', null, null, 'Renseignements', true);
select public.submit_lead('entreprise-b', '0b000000-0000-0000-0000-0000000000b1', null, 'Paul', '+22676000002', null, null, 'Kit solaire', true);

select throws_ok($$ select public.submit_lead('entreprise-c', null, null, 'Jean', '+22676000000', null, null, 'Bonjour', true) $$,
  'P0001', 'not_accepting', 'Adresse du propriétaire non confirmée : aucune demande (Q 25)');
select throws_ok($$ select public.submit_lead('inconnue', null, null, 'Jean', '+22676000000', null, null, 'Bonjour', true) $$,
  'P0001', 'not_found', 'Entreprise inconnue');
select throws_ok($$ select public.submit_lead('entreprise-a', null, null, 'Jean', '+22676000000', null, null, 'Bonjour', false) $$,
  'P0001', 'consent_required', 'Consentement obligatoire');
select throws_ok($$ select public.submit_lead('entreprise-a', '0a000000-0000-0000-0000-0000000000a2', null, 'Jean', '+22676000000', null, null, 'Bonjour', true) $$,
  'P0001', 'invalid_service', 'Service en brouillon refusé');
select throws_ok($$ select public.submit_lead('entreprise-a', '0b000000-0000-0000-0000-0000000000b1', null, 'Jean', '+22676000000', null, null, 'Bonjour', true) $$,
  'P0001', 'invalid_service', 'Service d''une autre entreprise refusé');
select throws_ok($$ select public.submit_lead('entreprise-a', null, null, 'Jean', '0676000000', null, null, 'Bonjour', true) $$,
  '23514', null, 'Numéro WhatsApp au format international obligatoire');
select throws_ok($$ select public.submit_lead('entreprise-a', null, null, 'Jean', '+22676000000', null, null, repeat('x', 1001), true) $$,
  '23514', null, 'Message de plus de 1 000 caractères refusé');
reset role;

-- Contenu enregistré (lu hors RLS pour le contrôle).
select is(
  (select jsonb_build_object('name', name, 'email', email, 'source', source_kind, 'support', source_support_id is not null,
     'assigned', assigned_profile_id, 'status', status, 'purge', purge_after::date = (now() + interval '6 months')::date)
   from public.leads where message = 'Forage pour une maison'),
  jsonb_build_object('name', 'Jean Kaboré', 'email', 'jean@exemple.bf', 'source', 'support', 'support', true,
     'assigned', '0a000000-0000-0000-0000-0000000000f1', 'status', 'new', 'purge', true),
  'Demande enregistrée : textes nettoyés, support d''origine, responsable, conservation de 6 mois (réglage de A)');
select is((select count(*)::int from public.lead_events where event = 'received'), 3, 'Événement « reçue » écrit pour chaque demande');
select is(
  (select assigned_profile_id from public.leads where organization_id = '0b000000-0000-0000-0000-00000000000b'), null,
  'Starter : pas de routage au responsable');

-- ------------------------------------------------------------- lecture
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.leads), 2, 'Propriétaire de A : ses 2 demandes, rien d''autre');
select is((select count(*)::int from public.lead_events where event = 'received'), 2, 'Propriétaire de A : historique de ses demandes seulement');
select throws_ok($$ update public.leads set status = 'converted' $$, '42501', null, 'Pas de modification directe des demandes (5b : par fonctions)');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
select is((select count(*)::int from public.leads), 0, 'Simple membre : aucune demande visible');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.leads), 1, 'Propriétaire de B : sa seule demande');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.leads) + (select count(*)::int from public.lead_events), 0,
  'Équipe Bethel Digital : aucun accès aux demandes (ADR 0007)');
reset role;

-- ---------------------------------------------------- limitation de débit
set local role service_role;
select is(
  array[public.rate_limit_hit('cle-de-test-0000000', 2, 600), public.rate_limit_hit('cle-de-test-0000000', 2, 600), public.rate_limit_hit('cle-de-test-0000000', 2, 600)],
  array[true, true, false], 'Limitation de débit : le 3e passage dans la fenêtre est refusé');
reset role;

select * from finish();
rollback;
