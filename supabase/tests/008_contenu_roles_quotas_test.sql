-- Contenu (étape 2a) : rôles, publication, quotas par offre, journal, champs protégés.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'membre-a@test.local');

insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A');

insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000003', 'member');

-- Offre Starter : 1 fiche, 6 services, 0 produit, 6 réalisations, 4 photos par réalisation.
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'starter', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

select plan(20);

-- ------------------------------------------------------------- simple membre
select pg_temp.as_user('a0000000-0000-0000-0000-000000000003');
set local role authenticated;
select throws_ok(
  $$ insert into public.services (organization_id, title) values ('0a000000-0000-0000-0000-00000000000a', 'Membre') $$,
  '42501', null, 'Un simple membre ne crée pas de contenu'
);

-- --------------------------------------------------------------- propriétaire
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;

select lives_ok(
  $$ insert into public.member_profiles (id, organization_id, slug, first_name, last_name, publication_status)
     values ('0a000000-0000-0000-0000-0000000000f1', '0a000000-0000-0000-0000-00000000000a', 'moussa', 'Moussa', 'O', 'published') $$,
  'Le propriétaire publie une première fiche'
);
select isnt(
  (select published_at from public.member_profiles where id = '0a000000-0000-0000-0000-0000000000f1'),
  null, 'La date de publication est posée par la base'
);
select throws_like(
  $$ insert into public.member_profiles (organization_id, slug, first_name, last_name, publication_status)
     values ('0a000000-0000-0000-0000-00000000000a', 'awa', 'Awa', 'K', 'published') $$,
  'quota_exceeded:max_profiles', 'Starter : une deuxième fiche publiée est refusée'
);
select lives_ok(
  $$ insert into public.member_profiles (id, organization_id, slug, first_name, last_name)
     values ('0a000000-0000-0000-0000-0000000000f2', '0a000000-0000-0000-0000-00000000000a', 'awa', 'Awa', 'K') $$,
  'Starter : une deuxième fiche reste possible en brouillon'
);
select lives_ok(
  $$ update public.member_profiles set publication_status = 'draft' where id = '0a000000-0000-0000-0000-0000000000f1';
     update public.member_profiles set publication_status = 'published' where id = '0a000000-0000-0000-0000-0000000000f2' $$,
  'Dépublier une fiche libère la place pour une autre'
);
select throws_like(
  $$ insert into public.products (organization_id, name, publication_status)
     values ('0a000000-0000-0000-0000-00000000000a', 'Kit', 'published') $$,
  'quota_exceeded:max_products', 'Starter : pas de produit publié (Business et plus)'
);
select lives_ok(
  $$ insert into public.services (organization_id, title, publication_status)
     select '0a000000-0000-0000-0000-00000000000a', 'Service ' || g, 'published' from generate_series(1, 6) g $$,
  'Starter : six services publiés'
);
select throws_like(
  $$ insert into public.services (organization_id, title, publication_status)
     values ('0a000000-0000-0000-0000-00000000000a', 'Service 7', 'published') $$,
  'quota_exceeded:max_services', 'Starter : le septième service publié est refusé'
);
select lives_ok(
  $$ update public.services set deleted_at = now() where title = 'Service 6';
     insert into public.services (organization_id, title, publication_status)
     values ('0a000000-0000-0000-0000-00000000000a', 'Service 7', 'published') $$,
  'Un service supprimé ne compte plus dans le quota'
);

-- Photos d'une réalisation (Starter : 4).
insert into public.projects (id, organization_id, title)
  values ('0a000000-0000-0000-0000-0000000000b1', '0a000000-0000-0000-0000-00000000000a', 'Forage de Koubri');
insert into public.media (id, organization_id, path, mime_type, size_bytes)
  select ('0a000000-0000-0000-0000-00000000e00' || g)::uuid, '0a000000-0000-0000-0000-00000000000a',
         'org/0a000000-0000-0000-0000-00000000000a/p' || g || '.webp', 'image/webp', 100
  from generate_series(1, 5) g;
select lives_ok(
  $$ insert into public.project_media (project_id, media_id, organization_id, position)
     select '0a000000-0000-0000-0000-0000000000b1', ('0a000000-0000-0000-0000-00000000e00' || g)::uuid,
            '0a000000-0000-0000-0000-00000000000a', g
     from generate_series(1, 4) g $$,
  'Starter : quatre photos par réalisation'
);
select throws_like(
  $$ insert into public.project_media (project_id, media_id, organization_id)
     values ('0a000000-0000-0000-0000-0000000000b1', '0a000000-0000-0000-0000-00000000e005', '0a000000-0000-0000-0000-00000000000a') $$,
  'quota_exceeded:max_project_photos', 'Starter : la cinquième photo est refusée'
);

-- Champs protégés.
select throws_ok(
  $$ update public.services set published_at = now() - interval '1 year' where title = 'Service 1' $$,
  '42501', null, 'La date de publication n''est pas modifiable par le client'
);
select throws_ok(
  $$ update public.organizations set is_demo = true where id = '0a000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'Le marquage « démonstration » est réservé à Bethel Digital'
);
select throws_ok(
  $$ update public.organizations set key_figures = '[{"value":"10 ans","label":"x"},{"value":"a","label":"b"},{"value":"a","label":"b"},{"value":"a","label":"b"},{"value":"a","label":"b"}]'
     where id = '0a000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'Pas plus de quatre chiffres clés'
);
select lives_ok(
  $$ update public.organizations
     set about = 'Présentation', key_figures = '[{"value":"10 ans","label":"d''expérience"}]',
         service_area = 'Tout le Burkina Faso', extra_phones = array['+22676000088']
     where id = '0a000000-0000-0000-0000-00000000000a' $$,
  'Le propriétaire complète la présentation de son entreprise'
);

select is(
  (select value from public.org_entitlements('0a000000-0000-0000-0000-00000000000a') where key = 'max_services'),
  '6'::jsonb, 'Un membre lit les limites de son offre (Starter : 6 services)'
);
select throws_ok(
  $$ select * from public.org_entitlements('0b000000-0000-0000-0000-00000000000b') $$,
  '42501', null, 'Les limites d''une autre organisation ne sont pas lisibles'
);
select throws_ok(
  $$ update public.organizations set opening_hours = '"24/7"'::jsonb where id = '0a000000-0000-0000-0000-00000000000a' $$,
  '23514', null, 'Les horaires sont un objet structuré'
);

reset role;
select ok(
  (select count(*) from public.audit_log where action = 'content.published' and organization_id = '0a000000-0000-0000-0000-00000000000a') >= 8,
  'Les publications sont inscrites au journal d''audit'
);

select * from finish();
rollback;
