-- Supports (étape 3a, ADR 0015) : création des lots, activation, isolation,
-- quotas, destinations, historique en ajout seul, résolution de /c/{code}.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'redacteur-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('d0000000-0000-0000-0000-000000000001', 'operations@test.local');

insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'editor'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');
insert into public.staff_members (user_id, role) values ('d0000000-0000-0000-0000-000000000001', 'operations');

-- A : Starter (2 supports) ; B : sans abonnement (aucun support).
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'starter', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');

insert into public.member_profiles (id, organization_id, slug, first_name, last_name, publication_status, has_own_page) values
  ('0a000000-0000-0000-0000-0000000000f1', '0a000000-0000-0000-0000-00000000000a', 'awa', 'Awa', 'K', 'published', true);
insert into public.member_profiles (id, organization_id, slug, first_name, last_name) values
  ('0b000000-0000-0000-0000-0000000000f1', '0b000000-0000-0000-0000-00000000000b', 'issa', 'Issa', 'B');

-- Codes connus d'avance (les codes d'un lot sont aléatoires).
insert into public.supports (id, code, type) values
  ('5a000000-0000-0000-0000-000000000001', 'AAAA22', 'card'),
  ('5a000000-0000-0000-0000-000000000002', 'AAAA33', 'sign'),
  ('5a000000-0000-0000-0000-000000000003', 'AAAA44', 'sticker');

create function pg_temp.as_user(p_id uuid, p_aal text default 'aal1') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

select plan(26);

select throws_ok($$ insert into public.supports (code, type) values ('AAAA0O', 'card') $$,
  '23514', null, 'Un code ambigu (0, O) est refusé');

-- ------------------------------------------------------------ lots (staff)
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001', 'aal2');
set local role authenticated;
select isnt(public.create_support_batch('Cartes essai', 'card', 3, true, true), null, 'Bethel Digital crée un lot');
select is((select count(*)::int from public.supports where batch_id is not null and private.valid_support_code(code) and is_test and has_nfc),
  3, 'Le lot contient 3 codes valides, marqués « essai » et NFC');
select is((select count(*)::int from public.support_events where event = 'created'), 3, 'Chaque création est inscrite à l''historique');

select pg_temp.as_user('d0000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$ select public.create_support_batch('X', 'card', 1) $$, '42501', null,
  'Sans double authentification, le staff ne crée pas de lot');
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.create_support_batch('X', 'card', 1) $$, '42501', null,
  'Un client ne crée pas de lot');

-- -------------------------------------------------------- activation (A)
select is((select count(*)::int from public.supports), 0, 'Un client ne voit aucun code non attribué');
select isnt(public.activate_support('aaaa22', '0a000000-0000-0000-0000-00000000000a', 'Carte de visite'), null,
  'Le propriétaire de A active un code (minuscules acceptées)');
select is((select status::text from public.supports where code = 'AAAA22'), 'active', 'Le code est actif chez A');

select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
select throws_ok($$ select public.activate_support('AAAA33', '0a000000-0000-0000-0000-00000000000a', 'x') $$,
  '42501', null, 'Un rédacteur n''active pas de support');

select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select throws_ok($$ select public.activate_support('AAAA22', '0b000000-0000-0000-0000-00000000000b', 'x') $$,
  '22023', 'code_unavailable', 'B ne prend pas un code déjà attribué');
select throws_ok($$ select public.activate_support('AAAA33', '0a000000-0000-0000-0000-00000000000a', 'x') $$,
  '42501', null, 'B n''active pas un code pour A');
select throws_ok($$ select public.activate_support('AAAA33', '0b000000-0000-0000-0000-00000000000b', 'x') $$,
  '22023', 'quota_exceeded:max_supports', 'Sans abonnement, aucun support ne s''active');
select is((select count(*)::int from public.supports), 0, 'B ne voit pas les supports de A');
select throws_ok($$ select public.update_support('5a000000-0000-0000-0000-000000000001', 'Piraté', 'organization_page') $$,
  '42501', null, 'B ne modifie pas un support de A');

-- -------------------------------------------- destinations et écritures (A)
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select throws_ok($$ update public.supports set label = 'Direct' where code = 'AAAA22' $$,
  '42501', null, 'Aucune écriture directe sur les supports');
select throws_ok($$ select public.update_support('5a000000-0000-0000-0000-000000000001', 'Carte', 'profile_page', '0b000000-0000-0000-0000-0000000000f1') $$,
  '22023', 'invalid_target', 'La fiche visée doit appartenir à l''entreprise');
select throws_ok($$ select public.update_support('5a000000-0000-0000-0000-000000000001', 'Carte', 'quote_form') $$,
  '22023', 'target_not_available', 'La destination « devis » n''est pas encore disponible');
select lives_ok($$ select public.update_support('5a000000-0000-0000-0000-000000000001', 'Carte d''Awa', 'profile_page', '0a000000-0000-0000-0000-0000000000f1') $$,
  'A dirige sa carte vers la fiche d''Awa');
select is(public.resolve_support('AAAA22') ->> 'path', '/entreprise-a/awa', 'La carte ouvre la fiche d''Awa');

select lives_ok($$ select public.activate_support('AAAA33', '0a000000-0000-0000-0000-00000000000a', 'Kakemono', 'projects') $$,
  'Deuxième support de A (quota Starter : 2)');
select throws_ok($$ select public.activate_support('AAAA44', '0a000000-0000-0000-0000-00000000000a', 'Autocollant') $$,
  '22023', 'quota_exceeded:max_supports', 'Le troisième support est refusé en Starter');

select lives_ok($$ select public.set_support_active('5a000000-0000-0000-0000-000000000002', false) $$, 'A désactive son kakemono');
select is(public.resolve_support('AAAA33'), '{"status": "disabled", "org_slug": "entreprise-a"}'::jsonb,
  'Un support désactivé mène à la page « plus actif », avec le lien vers l''entreprise');

reset role;
select throws_ok($$ update public.support_events set event = 'released' $$,
  '42501', 'support_events_append_only', 'L''historique ne se modifie pas, même côté serveur');

-- Offre expirée : la carte continue de fonctionner, vers la page de l'entreprise.
update public.subscriptions set status = 'expired', current_period_start = now() - interval '60 days', current_period_end = now() - interval '30 days'
  where organization_id = '0a000000-0000-0000-0000-00000000000a';
select is(public.resolve_support('aaaa22') ->> 'path', '/entreprise-a',
  'Offre expirée : la carte mène à la page de l''entreprise (version minimale)');

select * from finish();
rollback;
