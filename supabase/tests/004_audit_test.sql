-- Journal d'audit en ajout seul, y compris pour la clé de service et le propriétaire de la base.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into public.audit_log (actor_kind, action) values ('system', 'test.ligne');

select plan(5);

select throws_ok($$ update public.audit_log set action = 'test.modifiee' $$, '42501', null,
  'Même le propriétaire de la base ne modifie pas le journal');
select throws_ok($$ delete from public.audit_log $$, '42501', null,
  'Même le propriétaire de la base ne supprime pas le journal');
select throws_ok($$ truncate public.audit_log $$, '42501', null,
  'Même le propriétaire de la base ne vide pas le journal');

set local role service_role;
select lives_ok($$ insert into public.audit_log (actor_kind, action) values ('system', 'test.service') $$,
  'Le serveur peut écrire dans le journal');
select throws_ok($$ update public.audit_log set action = 'test.modifiee' $$, '42501', null,
  'Le serveur ne peut pas modifier le journal');

reset role;
select * from finish();
rollback;
