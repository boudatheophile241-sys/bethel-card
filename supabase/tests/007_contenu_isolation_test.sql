-- Contenu (étape 2a) : isolation entre entreprises et intégrité des références.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local');

insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B');

insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');

-- Offres actives : l'espace de stockage est contrôlé à l'envoi (étape 4c).
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');

-- Contenu de B, créé hors RLS.
insert into public.media (id, organization_id, path, mime_type, size_bytes) values
  ('0b000000-0000-0000-0000-0000000000e1', '0b000000-0000-0000-0000-00000000000b',
   'org/0b000000-0000-0000-0000-00000000000b/logo.webp', 'image/webp', 1000);
insert into public.departments (id, organization_id, name) values
  ('0b000000-0000-0000-0000-0000000000d1', '0b000000-0000-0000-0000-00000000000b', 'Technique');
insert into public.member_profiles (id, organization_id, slug, first_name, last_name) values
  ('0b000000-0000-0000-0000-0000000000f1', '0b000000-0000-0000-0000-00000000000b', 'awa', 'Awa', 'B');
insert into public.services (id, organization_id, title) values
  ('0b000000-0000-0000-0000-0000000000a1', '0b000000-0000-0000-0000-00000000000b', 'Forage');
insert into public.products (id, organization_id, name) values
  ('0b000000-0000-0000-0000-0000000000c1', '0b000000-0000-0000-0000-00000000000b', 'Kit');
insert into public.projects (id, organization_id, title) values
  ('0b000000-0000-0000-0000-0000000000b1', '0b000000-0000-0000-0000-00000000000b', 'Chantier');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

select plan(16);

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;

select is((select count(*)::int from public.media), 0, 'A ne voit pas les images de B');
select is((select count(*)::int from public.departments), 0, 'A ne voit pas les départements de B');
select is((select count(*)::int from public.member_profiles), 0, 'A ne voit pas les fiches de B');
select is((select count(*)::int from public.services), 0, 'A ne voit pas les services de B');
select is((select count(*)::int from public.products), 0, 'A ne voit pas les produits de B');
select is((select count(*)::int from public.projects), 0, 'A ne voit pas les réalisations de B');

select throws_ok(
  $$ insert into public.services (organization_id, title) values ('0b000000-0000-0000-0000-00000000000b', 'Intrus') $$,
  '42501', null, 'A ne crée pas de service chez B'
);
select is_empty(
  $$ update public.services set title = 'Piraté' where id = '0b000000-0000-0000-0000-0000000000a1' returning id $$,
  'A ne modifie pas un service de B'
);
select throws_ok(
  $$ delete from public.services where id = '0b000000-0000-0000-0000-0000000000a1' $$,
  '42501', null, 'Aucune suppression réelle de service par l''API'
);

-- Références croisées interdites (clés composites).
select lives_ok(
  $$ insert into public.services (id, organization_id, title)
     values ('0a000000-0000-0000-0000-0000000000a1', '0a000000-0000-0000-0000-00000000000a', 'Solaire') $$,
  'A crée son propre service'
);
select throws_ok(
  $$ update public.services set media_id = '0b000000-0000-0000-0000-0000000000e1'
     where id = '0a000000-0000-0000-0000-0000000000a1' $$,
  '23503', null, 'Un service de A ne peut pas utiliser une image de B'
);
select throws_ok(
  $$ update public.services set responsible_profile_id = '0b000000-0000-0000-0000-0000000000f1'
     where id = '0a000000-0000-0000-0000-0000000000a1' $$,
  '23503', null, 'Un service de A ne peut pas désigner un collaborateur de B'
);
select throws_ok(
  $$ insert into public.member_profiles (organization_id, slug, first_name, last_name, department_id)
     values ('0a000000-0000-0000-0000-00000000000a', 'issa', 'Issa', 'A', '0b000000-0000-0000-0000-0000000000d1') $$,
  '23503', null, 'Une fiche de A ne peut pas rejoindre un département de B'
);
select throws_ok(
  $$ update public.organizations set logo_media_id = '0b000000-0000-0000-0000-0000000000e1'
     where id = '0a000000-0000-0000-0000-00000000000a' $$,
  '23503', null, 'A ne peut pas prendre l''image de B comme logo'
);
select throws_ok(
  $$ insert into public.media (organization_id, path, mime_type, size_bytes)
     values ('0a000000-0000-0000-0000-00000000000a', 'org/0b000000-0000-0000-0000-00000000000b/x.webp', 'image/webp', 10) $$,
  '23514', null, 'Une image de A ne peut pas pointer vers le dossier de B'
);
select throws_ok(
  $$ update public.services set organization_id = '0b000000-0000-0000-0000-00000000000b'
     where id = '0a000000-0000-0000-0000-0000000000a1' $$,
  '42501', null, 'Un contenu ne change jamais d''organisation'
);

reset role;
select * from finish();
rollback;
