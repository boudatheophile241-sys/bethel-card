-- Rôles : ce que peuvent faire le propriétaire, l'admin, le staff ; colonnes protégées.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'admin-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('d0000000-0000-0000-0000-000000000001', 'staff@test.local');

insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B');

insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000002', 'admin'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');

insert into public.staff_members (user_id, role) values
  ('d0000000-0000-0000-0000-000000000001', 'support');

create function pg_temp.as_user(p_id uuid, p_aal text default 'aal1') returns void
language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;

select plan(15);

-- ------------------------------------------------------------- admin de A
select pg_temp.as_user('a0000000-0000-0000-0000-000000000002');
set local role authenticated;

select isnt_empty(
  $$ update public.organizations set name = 'Entreprise A SARL' where id = '0a000000-0000-0000-0000-00000000000a' returning id $$,
  'L''admin modifie les informations de son organisation'
);
select throws_ok(
  $$ update public.organizations set status = 'active' where id = '0a000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'L''admin ne peut pas changer le statut (modération)'
);
select throws_ok(
  $$ update public.organizations set verification_status = 'verified' where id = '0a000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'L''admin ne peut pas s''attribuer le badge vérifié'
);
select throws_ok(
  $$ update public.organizations set slug = 'nouvelle-adresse' where id = '0a000000-0000-0000-0000-00000000000a' $$,
  '42501', null, 'Le changement d''adresse passe par une action serveur'
);
select is_empty(
  $$ update public.organization_members set status = 'disabled'
     where user_id = 'a0000000-0000-0000-0000-000000000001' returning id $$,
  'L''admin ne gère pas les membres'
);
select throws_ok(
  $$ update public.user_accounts set email_verified_at = now() where id = 'a0000000-0000-0000-0000-000000000002' $$,
  '42501', null, 'Personne ne marque soi-même son e-mail comme vérifié'
);

-- ------------------------------------------------------ propriétaire de A
reset role;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
set local role authenticated;

select isnt_empty(
  $$ update public.organization_members set status = 'disabled'
     where user_id = 'a0000000-0000-0000-0000-000000000002' returning id $$,
  'Le propriétaire désactive un admin'
);
select throws_ok(
  $$ delete from public.organization_members where user_id = 'a0000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'On ne retire pas le dernier propriétaire'
);
select throws_ok(
  $$ update public.organization_members set role = 'admin' where user_id = 'a0000000-0000-0000-0000-000000000001' $$,
  '23514', null, 'Le dernier propriétaire ne se rétrograde pas'
);
select throws_ok(
  $$ insert into public.staff_members (user_id, role) values ('a0000000-0000-0000-0000-000000000001', 'super_admin') $$,
  '42501', null, 'Aucune auto-promotion dans l''équipe Bethel Digital'
);

-- ------------------------------------------------------------------ staff
reset role;
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001', 'aal1');
set local role authenticated;
select is((select count(*)::int from public.organizations), 0,
  'Sans double authentification, le staff ne voit rien');

reset role;
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001', 'aal2');
set local role authenticated;
select is((select count(*)::int from public.organizations where slug in ('entreprise-a', 'entreprise-b')), 2,
  'Avec double authentification, le staff lit les organisations');
select is_empty(
  $$ update public.organizations set name = 'Modifiée par le staff' returning id $$,
  'Le staff ne modifie pas une organisation en direct'
);
select is((select count(*)::int from public.audit_log), 0,
  'Un staff « support » ne lit pas le journal d''audit');
select ok((select count(*)::int from public.staff_members where user_id = 'd0000000-0000-0000-0000-000000000001') = 1,
  'Le staff voit l''équipe Bethel Digital');

reset role;
select * from finish();
rollback;
