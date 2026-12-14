-- Statistiques (étape 5c) : écriture réservée au serveur, dédoublonnage par
-- chargement, canal QR/NFC seulement depuis un support de l'entreprise, ajout
-- seul, demandes et conversions comptées par la base, lecture selon l'offre,
-- agrégats par jour sans double compte, purge.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(25);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'membre-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('e0000000-0000-0000-0000-000000000001', 'proprietaire-e@test.local'),
  ('d0000000-0000-0000-0000-000000000001', 'staff@test.local');

insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B'),
  ('0e000000-0000-0000-0000-00000000000e', 'entreprise-e', 'Entreprise E');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'member'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner'),
  ('0e000000-0000-0000-0000-00000000000e', 'e0000000-0000-0000-0000-000000000001', 'owner');
insert into public.staff_members (user_id, role) values ('d0000000-0000-0000-0000-000000000001', 'super_admin');
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '3 days', now() + interval '27 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'starter', 'monthly', 'active', now() - interval '3 days', now() + interval '27 days'),
  ('0e000000-0000-0000-0000-00000000000e', 'enterprise', 'monthly', 'active', now() - interval '3 days', now() + interval '27 days');
insert into public.member_profiles (id, organization_id, slug, first_name, last_name, publication_status, has_own_page) values
  ('0e000000-0000-0000-0000-0000000000f1', '0e000000-0000-0000-0000-00000000000e', 'awa', 'Awa', 'Traoré', 'published', true);
insert into public.supports (id, code, type, organization_id, status) values
  ('5a000000-0000-0000-0000-000000000001', 'AAAA22', 'card', '0a000000-0000-0000-0000-00000000000a', 'active'),
  ('5a000000-0000-0000-0000-000000000002', 'AAAA33', 'sign', '0a000000-0000-0000-0000-00000000000a', 'active'),
  ('5b000000-0000-0000-0000-000000000001', 'BBBB22', 'card', '0b000000-0000-0000-0000-00000000000b', 'active');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

-- ---------------------------------------------------------------- accès
set local role anon;
select throws_ok($$ select public.record_page_event('entreprise-a', null, 'page_view', 'direct', null, null, 'mobile', null, gen_random_uuid()) $$,
  '42501', null, 'Visiteur : pas d''écriture directe (le serveur filtre d''abord les robots)');
reset role;
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select throws_ok($$ select * from public.analytics_events $$, '42501', null, 'Événements bruts illisibles pour les clients');
select throws_ok($$ select * from public.analytics_daily $$, '42501', null, 'Agrégats lus seulement par la fonction qui applique l''offre');
reset role;

-- ------------------------------------------------------------ écriture
set local role service_role;
select is(public.record_page_event('entreprise-a', null, 'page_view', 'nfc', 'aaaa22', null, 'mobile', null, '11111111-1111-4111-8111-000000000001'),
  true, 'Consultation comptée');
select is(public.record_page_event('entreprise-a', null, 'page_view', 'nfc', 'aaaa22', null, 'mobile', null, '11111111-1111-4111-8111-000000000001'),
  false, 'Même chargement : pas de double compte');
select public.record_page_event('entreprise-a', null, 'page_view', 'qr', 'AAAA22', null, 'mobile', null, '11111111-1111-4111-8111-000000000002');
select public.record_page_event('entreprise-a', null, 'page_view', 'qr', 'AAAA33', null, 'tablet', null, '11111111-1111-4111-8111-000000000003');
select public.record_page_event('entreprise-a', null, 'page_view', 'nfc', 'BBBB22', null, 'mobile', null, '11111111-1111-4111-8111-000000000004');
select public.record_page_event('entreprise-a', null, 'page_view', 'qr', null, null, 'desktop', null, '11111111-1111-4111-8111-000000000005');
select public.record_page_event('entreprise-a', null, 'page_view', 'link', null, null, 'mobile', 'Facebook.com', '11111111-1111-4111-8111-000000000006');
select public.record_page_event('entreprise-a', null, 'click_whatsapp', 'nfc', 'AAAA22', 'whatsapp', 'mobile', null, '11111111-1111-4111-8111-000000000001');
select is(public.record_page_event('entreprise-a', null, 'click_whatsapp', 'nfc', 'AAAA22', 'whatsapp', 'mobile', null, '11111111-1111-4111-8111-000000000001'),
  false, 'Deux appuis sur WhatsApp dans le même chargement : une interaction');
select public.record_page_event('entreprise-a', null, 'click_call', 'nfc', 'AAAA22', 'call', 'mobile', null, '11111111-1111-4111-8111-000000000001');
select throws_ok($$ select public.record_page_event('entreprise-a', null, 'lead_submitted', 'direct', null, null, null, null, gen_random_uuid()) $$,
  'P0001', 'invalid_event', 'Une demande ne peut pas être déclarée par la page');
select is(public.record_page_event('inconnue', null, 'page_view', 'direct', null, null, null, null, gen_random_uuid()), false, 'Entreprise inconnue : rien');
select is(public.record_page_event('entreprise-e', 'inconnu', 'page_view', 'direct', null, null, null, null, gen_random_uuid()), false, 'Fiche inconnue : rien');
select public.record_page_event('entreprise-e', 'awa', 'page_view', 'direct', null, null, 'mobile', null, gen_random_uuid());
reset role;

select is(
  (select array_agg(channel::text || ':' || coalesce(support_id::text, '-') order by id) from public.analytics_events
   where organization_id = '0a000000-0000-0000-0000-00000000000a' and event_type = 'page_view'),
  array['nfc:5a000000-0000-0000-0000-000000000001', 'qr:5a000000-0000-0000-0000-000000000001', 'qr:5a000000-0000-0000-0000-000000000002',
        'direct:-', 'direct:-', 'link:-'],
  'Canal QR/NFC seulement avec un support actif de l''entreprise ; support d''une autre entreprise ignoré');
select is((select referrer_host from public.analytics_events where channel = 'link'), 'facebook.com', 'Domaine d''origine seulement, en minuscules');
select is((select page_kind::text from public.analytics_events where organization_id = '0e000000-0000-0000-0000-00000000000e'), 'profile',
  'Consultation d''une fiche de collaborateur');
select throws_ok($$ update public.analytics_events set channel = 'qr' $$, 'P0001', 'append_only', 'Événements en ajout seul (modification refusée)');
select throws_ok($$ delete from public.analytics_events $$, 'P0001', 'append_only', 'Événements en ajout seul (suppression refusée)');

-- ------------------------------------------------- demandes et conversions
insert into public.leads (id, organization_id, source_support_id, source_channel, name, whatsapp, message, consent_at, purge_after) values
  ('1a000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-00000000000a', '5a000000-0000-0000-0000-000000000001', 'nfc',
   'Jean', '+22676000001', 'Forage', now(), now() + interval '12 months');
update public.leads set converted_at = now(), status = 'converted' where id = '1a000000-0000-0000-0000-000000000001';
select is(
  (select array_agg(event_type::text || ':' || channel::text order by id) from public.analytics_events where event_type in ('lead_submitted', 'lead_converted')),
  array['lead_submitted:nfc', 'lead_converted:nfc'], 'Demande et conversion comptées par la base, avec le canal d''origine');

-- ------------------------------------------- agrégats : hier + aujourd'hui
insert into public.analytics_events (organization_id, channel, event_type, occurred_at) values
  ('0a000000-0000-0000-0000-00000000000a', 'qr', 'page_view', now() - interval '1 day'),
  ('0a000000-0000-0000-0000-00000000000a', 'qr', 'page_view', now() - interval '1 day');
select ok(private.refresh_analytics_daily((now() at time zone 'Africa/Ouagadougou')::date - 3) > 0, 'Agrégats recalculés depuis les événements');
select ok(private.refresh_analytics_daily((now() at time zone 'Africa/Ouagadougou')::date - 3) > 0, 'Recalcul répétable');

-- ------------------------------------------------------------- lecture
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((public.get_org_stats('0a000000-0000-0000-0000-00000000000a', 30) -> 'totals'),
  '{"views": 8, "interactions": 2, "leads": 1, "conversions": 1}'::jsonb,
  'Business : 6 consultations aujourd''hui + 2 hier, sans double compte entre agrégats et jour en cours');
select is((public.get_org_stats('0a000000-0000-0000-0000-00000000000a', 30) -> 'by_channel'),
  '{"qr": 4, "nfc": 1, "link": 1, "direct": 2}'::jsonb, 'Business : consultations par canal');
select is(
  (select jsonb_object_agg(s ->> 'code', jsonb_build_array((s ->> 'views')::int, (s ->> 'leads')::int))
   from jsonb_array_elements(public.get_org_stats('0a000000-0000-0000-0000-00000000000a', 30) -> 'by_support') as s),
  '{"AAAA22": [2, 1], "AAAA33": [1, 0]}'::jsonb, 'Business : consultations et demandes par support');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select is(
  (select jsonb_build_object('niveau', r ->> 'level', 'jours', (r ->> 'days')::int, 'detail', r ? 'by_channel')
   from public.get_org_stats('0b000000-0000-0000-0000-00000000000b', 365) as r),
  '{"niveau": "views", "jours": 30, "detail": false}'::jsonb, 'Starter : totaux seulement, historique limité à 30 jours');
select pg_temp.as_user('e0000000-0000-0000-0000-000000000001');
select is((public.get_org_stats('0e000000-0000-0000-0000-00000000000e', 30) -> 'by_profile' -> 0 ->> 'views')::int, 1,
  'Enterprise : consultations par collaborateur');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.get_org_stats('0a000000-0000-0000-0000-00000000000a', 30) $$, 'P0001', 'not_found', 'Autre entreprise : refus');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
select throws_ok($$ select public.get_org_stats('0a000000-0000-0000-0000-00000000000a', 30) $$, 'P0001', 'not_found', 'Simple membre : refus');
reset role;

-- --------------------------------------------------------------- purge
insert into public.analytics_events (organization_id, event_type, occurred_at) values
  ('0a000000-0000-0000-0000-00000000000a', 'page_view', now() - interval '14 months');
update public.analytics_seen set seen_at = now() - interval '2 days';
select private.purge_analytics();
select is(
  (select jsonb_build_object('anciens', (select count(*) from public.analytics_events where occurred_at < now() - interval '13 months'),
                             'jetons', (select count(*) from public.analytics_seen))),
  '{"anciens": 0, "jetons": 0}'::jsonb, 'Purge : événements de plus de 13 mois et jetons de plus d''un jour');

select * from finish();
rollback;
