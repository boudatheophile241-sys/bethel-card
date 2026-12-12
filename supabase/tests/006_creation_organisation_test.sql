-- Création d'organisation : propriétaire, essai Business de 14 jours, slugs, anti-abus.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into auth.users (id, email) values
  ('c0000000-0000-0000-0000-000000000001', 'fondateur@test.local'),
  ('c0000000-0000-0000-0000-000000000002', 'autre@test.local');

create function pg_temp.as_user(p_id uuid) returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
$$;

select plan(13);

select ok(
  exists (select 1 from public.user_accounts where id = 'c0000000-0000-0000-0000-000000000001'),
  'Le compte est créé automatiquement à l''inscription'
);

select pg_temp.as_user('c0000000-0000-0000-0000-000000000001');
set local role authenticated;

select lives_ok(
  $$ select public.create_organization('Sahel Forage', 'sahel-forage', 'company', 'forage', '+22670112233') $$,
  'Un utilisateur connecté crée son organisation'
);
select throws_ok(
  $$ select public.create_organization('Tarifs', 'tarifs', 'company', null, '+22670112244') $$,
  '23514', null, 'Un slug réservé est refusé'
);
select throws_ok(
  $$ select public.create_organization('Mauvais', 'sahel--forage', 'company', null, '+22670112244') $$,
  '23514', null, 'Un slug mal formé est refusé'
);
select throws_ok(
  $$ select public.create_organization('Court', 'ab', 'company', null, '+22670112244') $$,
  '23514', null, 'Un slug trop court est refusé'
);
select throws_ok(
  $$ select public.create_organization('Doublon', 'sahel-forage', 'company', null, '+22670112244') $$,
  '23505', null, 'Un slug déjà pris est refusé'
);
select throws_ok(
  $$ select public.create_organization('Numéro', 'numero-faux', 'company', null, '70112244') $$,
  '23514', null, 'Un numéro WhatsApp mal formé est refusé'
);

reset role;

select is(
  (select m.role::text
   from public.organization_members m join public.organizations o on o.id = m.organization_id
   where o.slug = 'sahel-forage' and m.user_id = 'c0000000-0000-0000-0000-000000000001'),
  'owner', 'Le créateur est propriétaire'
);
select is(
  (select s.plan_code || '/' || s.status::text || '/' || extract(day from s.trial_ends_at - s.current_period_start)::text
   from public.subscriptions s join public.organizations o on o.id = s.organization_id
   where o.slug = 'sahel-forage'),
  'business/trialing/14', 'Essai Business de 14 jours'
);
select is(
  (select a.last_active_org_id = o.id
   from public.user_accounts a, public.organizations o
   where a.id = 'c0000000-0000-0000-0000-000000000001' and o.slug = 'sahel-forage'),
  true, 'L''organisation devient l''organisation courante'
);
select is(
  (select count(*)::int from public.audit_log l join public.organizations o on o.id = l.organization_id
   where l.action = 'organization.created' and o.slug = 'sahel-forage'),
  1, 'La création est journalisée'
);

-- Un seul essai par numéro WhatsApp.
select pg_temp.as_user('c0000000-0000-0000-0000-000000000002');
set local role authenticated;
select public.create_organization('Sahel Bis', 'sahel-bis', 'company', null, '+22670112233');
reset role;
select is(
  (select count(*)::int from public.subscriptions s join public.organizations o on o.id = s.organization_id where o.slug = 'sahel-bis'),
  0, 'Pas de second essai avec le même numéro WhatsApp'
);

set local role anon;
select throws_ok(
  $$ select public.create_organization('Anonyme', 'anonyme', 'company', null, '+22670112255') $$,
  '42501', null, 'Un visiteur anonyme ne crée pas d''organisation'
);

reset role;
select * from finish();
rollback;
