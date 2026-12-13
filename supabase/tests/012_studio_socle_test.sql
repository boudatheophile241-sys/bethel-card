-- Studio, socle (étape 4a, ADR 0016) : lecture réservée aux membres, aucune
-- écriture directe, versions immuables, mise en page publiée filtrée selon
-- l'offre et les blocs masqués.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(17);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local');
insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');
-- A : Business (tous les blocs). B : Starter (blocs essentiels).
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'starter', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

-- Rien de publié : pas de mise en page, le code applique celle par défaut.
select is(public.get_public_page('entreprise-a') -> 'layout', 'null'::jsonb, 'Rien de publié : mise en page par défaut');

-- Page de A, brouillon et version 1 (écrits ici en tant que serveur).
insert into public.pages (id, organization_id) values
  ('9a000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-00000000000a'),
  ('9b000000-0000-0000-0000-000000000001', '0b000000-0000-0000-0000-00000000000b');
insert into public.page_drafts (page_id, organization_id, schema_version, theme, blocks) values
  ('9a000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-00000000000a', 1, '{"accent":"vert"}',
   '[{"id":"h","type":"header"},{"id":"a","type":"actions"},{"id":"t","type":"team"}]');
insert into public.page_versions (id, page_id, organization_id, version_number, schema_version, theme, blocks) values
  ('9a000000-0000-0000-0000-0000000000a1', '9a000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-00000000000a', 1, 1,
   '{"accent":"prune"}',
   '[{"id":"h","type":"header"},{"id":"a","type":"actions"},{"id":"t","type":"team"},{"id":"s","type":"services","hidden":true},{"id":"p","type":"projects"}]'),
  ('9b000000-0000-0000-0000-0000000000b1', '9b000000-0000-0000-0000-000000000001', '0b000000-0000-0000-0000-00000000000b', 1, 1,
   '{"accent":"vert"}',
   '[{"id":"h","type":"header"},{"id":"a","type":"actions"},{"id":"t","type":"team"},{"id":"pr","type":"products"},{"id":"s","type":"services"}]');
update public.pages set published_version_id = '9a000000-0000-0000-0000-0000000000a1', published_at = now()
  where id = '9a000000-0000-0000-0000-000000000001';
update public.pages set published_version_id = '9b000000-0000-0000-0000-0000000000b1', published_at = now()
  where id = '9b000000-0000-0000-0000-000000000001';

select throws_ok(
  $$ update public.pages set published_version_id = '9b000000-0000-0000-0000-0000000000b1' where id = '9a000000-0000-0000-0000-000000000001' $$,
  '23503', null, 'La version en ligne appartient à la même page');
select throws_ok(
  $$ insert into public.pages (organization_id) values ('0a000000-0000-0000-0000-00000000000a') $$,
  '23505', null, 'Une seule page entreprise par organisation');

-- Lecture publique.
select is(public.get_public_page('entreprise-a') #>> '{layout,theme,accent}', 'prune', 'Le thème publié est renvoyé');
select is(
  (select jsonb_agg(b ->> 'type') from jsonb_array_elements(public.get_public_page('entreprise-a') #> '{layout,blocks}') b),
  '["header","actions","team","projects"]'::jsonb,
  'Ordre publié, sans le bloc masqué');
select is(
  (select jsonb_agg(b ->> 'type') from jsonb_array_elements(public.get_public_page('entreprise-b') #> '{layout,blocks}') b),
  '["header","actions","services"]'::jsonb,
  'Starter : Équipe et Produits ne sont pas affichés');
select ok(
  (select blocks::text ~ 'products' from public.page_versions where id = '9b000000-0000-0000-0000-0000000000b1'),
  'Starter : les blocs hors offre restent dans le document');
select is(public.get_public_page('entreprise-a') #>> '{layout,version}', '1', 'Numéro de version renvoyé');

-- Sans offre active : version minimale, sans mise en page.
delete from public.subscriptions where organization_id = '0b000000-0000-0000-0000-00000000000b';
select is(public.get_public_page('entreprise-b') ? 'layout', false, 'Version minimale : aucune mise en page');

-- Versions immuables, même pour le serveur.
select throws_ok(
  $$ update public.page_versions set theme = '{}' where id = '9a000000-0000-0000-0000-0000000000a1' $$,
  '42501', 'page_versions_immutable', 'Une version publiée ne se modifie pas');
select throws_ok(
  $$ delete from public.page_versions where id = '9a000000-0000-0000-0000-0000000000a1' $$,
  '42501', 'page_versions_immutable', 'Une version publiée ne se supprime pas');

-- Membres : lecture de leur entreprise seulement, aucune écriture directe.
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.page_drafts), 1, 'A lit son brouillon');
select is((select count(*)::int from public.page_versions), 1, 'A lit ses versions, pas celles de B');
select throws_ok(
  $$ update public.page_drafts set revision = 9 $$,
  '42501', null, 'Aucune modification directe du brouillon');
select throws_ok(
  $$ insert into public.page_versions (page_id, organization_id, version_number, schema_version, theme, blocks)
     values ('9a000000-0000-0000-0000-000000000001', '0a000000-0000-0000-0000-00000000000a', 2, 1, '{}', '[]') $$,
  '42501', null, 'Aucune publication directe');
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select is((select count(*)::int from public.page_drafts), 0, 'B ne voit pas le brouillon de A');
reset role;

set local role anon;
select throws_ok($$ select * from public.page_drafts $$, '42501', null, 'Un visiteur ne lit pas les brouillons');
reset role;

select * from finish();
rollback;
