-- Isolation entre entreprises : un membre de A ne lit, ne modifie, n'insère ni ne
-- supprime aucune donnée de B. anon ne lit aucune table métier.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

-- ---------------------------------------------------------------- jeu d'essai
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'admin-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('c0000000-0000-0000-0000-000000000001', 'exterieur@test.local');

insert into public.organizations (id, slug, name, whatsapp) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A', '+22670000001'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B', '+22670000002');

insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'admin'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');

insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end) values
  ('0a000000-0000-0000-0000-00000000000a', 'starter', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'business', 'monthly', 'active', now() - interval '1 day', now() + interval '29 days');

insert into public.entitlement_overrides (organization_id, key, value, reason) values
  ('0b000000-0000-0000-0000-00000000000b', 'max_profiles', '50', 'geste commercial');

insert into public.audit_log (actor_kind, organization_id, action) values
  ('system', '0a000000-0000-0000-0000-00000000000a', 'test.a'),
  ('system', '0b000000-0000-0000-0000-00000000000b', 'test.b');

create function pg_temp.as_user(p_id uuid, p_aal text default 'aal1') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

select plan(16);

-- ------------------------------------------------ propriétaire de A connecté
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;

select results_eq(
  'select id from public.organizations',
  $$ values ('0a000000-0000-0000-0000-00000000000a'::uuid) $$,
  'A ne voit que sa propre organisation'
);
select is(
  (select count(*)::int from public.organization_members where organization_id = '0b000000-0000-0000-0000-00000000000b'),
  0, 'A ne voit pas les membres de B'
);
select is(
  (select count(*)::int from public.subscriptions where organization_id = '0b000000-0000-0000-0000-00000000000b'),
  0, 'A ne voit pas l''abonnement de B'
);
select is(
  (select count(*)::int from public.entitlement_overrides),
  0, 'A ne voit pas les dérogations de B'
);
select results_eq(
  'select action from public.audit_log',
  $$ values ('test.a'::text) $$,
  'Le propriétaire de A ne voit que le journal de A'
);
select results_eq(
  'select id from public.user_accounts',
  $$ values ('a0000000-0000-0000-0000-000000000001'::uuid) $$,
  'Un utilisateur ne voit que son propre compte'
);
select is_empty(
  $$ update public.organizations set name = 'Piratée' where id = '0b000000-0000-0000-0000-00000000000b' returning id $$,
  'A ne peut pas modifier B'
);
select is_empty(
  $$ delete from public.organization_members where organization_id = '0b000000-0000-0000-0000-00000000000b' returning id $$,
  'A ne peut pas supprimer les membres de B'
);
select throws_ok(
  $$ insert into public.organization_members (organization_id, user_id, role)
     values ('0b000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-000000000001', 'admin') $$,
  '42501', null, 'A ne peut pas s''ajouter à B'
);
select throws_ok(
  $$ insert into public.organizations (slug, name) values ('entreprise-c', 'C') $$,
  '42501', null, 'Pas de création d''organisation en direct (seulement par la fonction dédiée)'
);
select throws_ok(
  $$ insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end)
     values ('0a000000-0000-0000-0000-00000000000a', 'enterprise', 'annual', 'active', now(), now() + interval '1 year') $$,
  '42501', null, 'Un client ne peut pas s''attribuer une offre'
);

-- ------------------------------------------------------------------ extérieur
reset role;
select pg_temp.as_user('c0000000-0000-0000-0000-000000000001');
set local role authenticated;
select is((select count(*)::int from public.organizations), 0, 'Un non-membre ne voit aucune organisation');
select is((select count(*)::int from public.organization_members), 0, 'Un non-membre ne voit aucun membre');

-- ----------------------------------------------------------------------- anon
reset role;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;
select throws_ok('select * from public.organizations', '42501', null, 'anon ne lit pas les organisations');
select throws_ok('select * from public.subscriptions', '42501', null, 'anon ne lit pas les abonnements');
select isnt_empty('select code from public.plans', 'anon lit les offres publiques');

reset role;
-- Contrôle final, hors RLS : B est intact.
select * from finish();
rollback;
