-- Studio, écriture (étape 4b) : seuls le propriétaire et les administrateurs
-- enregistrent et publient ; verrou optimiste ; restauration selon l'offre ;
-- droits du Studio renvoyés avec la page publique.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(21);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'membre-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local');
insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'member'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');
-- A : Business. B : Starter.
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'starter', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

set local role authenticated;

-- Membre simple : ni enregistrement ni publication.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
select throws_ok(
  $$ select public.save_page_draft('0a000000-0000-0000-0000-00000000000a', 0, 1, '{}', '[]') $$,
  '42501', 'not_allowed', 'Un membre simple n''enregistre pas le brouillon');

-- B ne touche pas à A.
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select throws_ok(
  $$ select public.save_page_draft('0a000000-0000-0000-0000-00000000000a', 0, 1, '{}', '[]') $$,
  '42501', 'not_allowed', 'Une autre entreprise n''enregistre pas le brouillon de A');

-- Propriétaire de A.
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select is(public.save_page_draft('0a000000-0000-0000-0000-00000000000a', 0, 1, '{"accent":"vert"}',
  '[{"id":"h","type":"header"},{"id":"a","type":"actions"},{"id":"s","type":"services"}]'), 1,
  'Premier enregistrement : page et brouillon créés, révision 1');
select is((select count(*)::int from public.pages), 1, 'Une page créée');
select throws_ok(
  $$ select public.save_page_draft('0a000000-0000-0000-0000-00000000000a', 0, 1, '{}', '[]') $$,
  'P0001', 'revision_conflict', 'Révision périmée : refus au lieu d''écraser');
select is(public.save_page_draft('0a000000-0000-0000-0000-00000000000a', 1, 1, '{"accent":"prune"}',
  '[{"id":"h","type":"header"},{"id":"a","type":"actions"},{"id":"p","type":"projects"},{"id":"s","type":"services"}]'), 2,
  'Enregistrement suivant : révision 2');
select throws_ok(
  $$ select public.save_page_draft('0a000000-0000-0000-0000-00000000000a', 2, 1, '"texte"', '[]') $$,
  '23514', null, 'Le thème doit être un objet');

-- Le brouillon ne se voit pas en ligne.
select is(public.get_public_page('entreprise-a') -> 'layout', 'null'::jsonb, 'Brouillon seul : rien en ligne');

select throws_ok(
  $$ select public.publish_page('0a000000-0000-0000-0000-00000000000a', 1) $$,
  'P0001', 'revision_conflict', 'On ne publie que la révision validée par le serveur');
select is(public.publish_page('0a000000-0000-0000-0000-00000000000a', 2), 1, 'Publication : version 1');
select is(public.get_public_page('entreprise-a') #>> '{layout,theme,accent}', 'prune', 'La page en ligne suit la version publiée');
select is(
  (select jsonb_agg(b ->> 'type') from jsonb_array_elements(public.get_public_page('entreprise-a') #> '{layout,blocks}') b),
  '["header","actions","projects","services"]'::jsonb, 'Ordre publié');
select is((select count(*)::int from public.audit_log where action = 'page.published'), 1, 'Publication journalisée');

-- Modifier puis republier : version 2 ; restaurer la version 1 dans le brouillon.
select is(public.save_page_draft('0a000000-0000-0000-0000-00000000000a', 2, 1, '{"accent":"bleu"}',
  '[{"id":"h","type":"header"},{"id":"a","type":"actions"}]'), 3, 'Nouveau brouillon');
select is(public.publish_page('0a000000-0000-0000-0000-00000000000a', 3), 2, 'Publication : version 2');
select is(public.restore_page_version('0a000000-0000-0000-0000-00000000000a',
  (select id from public.page_versions where version_number = 1), 3), 4, 'Restauration dans le brouillon (Business)');
select is((select theme ->> 'accent' from public.page_drafts), 'prune', 'Le brouillon reprend la version 1');
select is(public.get_public_page('entreprise-a') #>> '{layout,theme,accent}', 'bleu', 'La page en ligne ne change pas avant de publier');

-- Starter : pas de restauration ; droits du Studio renvoyés avec la page.
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001');
select public.save_page_draft('0b000000-0000-0000-0000-00000000000b', 0, 1, '{}', '[{"id":"h","type":"header"},{"id":"a","type":"actions"}]');
select public.publish_page('0b000000-0000-0000-0000-00000000000b', 1);
select public.save_page_draft('0b000000-0000-0000-0000-00000000000b', 1, 1, '{"accent":"bleu"}', '[{"id":"h","type":"header"},{"id":"a","type":"actions"}]');
select public.publish_page('0b000000-0000-0000-0000-00000000000b', 2);
select throws_ok(
  $$ select public.restore_page_version('0b000000-0000-0000-0000-00000000000b',
       (select id from public.page_versions where organization_id = '0b000000-0000-0000-0000-00000000000b' and version_number = 1), 2) $$,
  'P0001', 'not_in_plan:version_history', 'Starter : pas de restauration d''une ancienne version');
select public.save_page_draft('0b000000-0000-0000-0000-00000000000b', 2, 1, '{"accent":"ocre"}', '[{"id":"h","type":"header"},{"id":"a","type":"actions"}]');
select is(public.restore_page_version('0b000000-0000-0000-0000-00000000000b',
  (select id from public.page_versions where organization_id = '0b000000-0000-0000-0000-00000000000b' and version_number = 2), 3), 4,
  'Toute offre : revenir à la version en ligne');
reset role;
select is(
  jsonb_build_array(public.get_public_page('entreprise-b') ->> 'theme_level', public.get_public_page('entreprise-b') ->> 'remove_branding'),
  '["basic", "false"]'::jsonb, 'Starter : thème de base, mention Bethel Card affichée');

select * from finish();
rollback;
