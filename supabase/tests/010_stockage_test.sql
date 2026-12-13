-- Stockage des images (étape 2a) : bucket public-media, écriture limitée au
-- dossier de son organisation, WebP uniquement.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'membre-a@test.local');

insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B');

insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'member');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

select plan(7);

select is(
  (select public::text || ' ' || array_to_string(allowed_mime_types, ',') from storage.buckets where id = 'public-media'),
  'true image/webp,application/pdf',
  'Bucket public-media : public, WebP et PDF uniquement (pas de SVG)'
);

select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;

select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('public-media', 'org/0a000000-0000-0000-0000-00000000000a/logo.webp') $$,
  'Le propriétaire de A écrit dans le dossier de A'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('public-media', 'org/0b000000-0000-0000-0000-00000000000b/intrus.webp') $$,
  '42501', null, 'A n''écrit pas dans le dossier de B'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('public-media', 'autre/chemin.webp') $$,
  '42501', null, 'Un chemin hors du format org/{id}/ est refusé'
);
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('public-media', 'org/0a000000-0000-0000-0000-00000000000a/../x.webp') $$,
  '42501', null, 'Un chemin détourné est refusé'
);

reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('public-media', 'org/0a000000-0000-0000-0000-00000000000a/membre.webp') $$,
  '42501', null, 'Un simple membre n''envoie pas d''image'
);
select is(
  (select count(*)::int from storage.objects where bucket_id = 'public-media'),
  1, 'Un membre voit les fichiers de son organisation'
);

reset role;
select * from finish();
rollback;
