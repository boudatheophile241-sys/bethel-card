-- Activation manuelle des offres (étape 6a, ADR 0019) : réservée aux agents
-- « operations » et « super_admin » avec double authentification ; aperçu et
-- montant indicatif (prorata) ; prolongation, montée en gamme, descente
-- refusée en cours de période ; double envoi refusé ; annulation ; états
-- tenus à jour ; lecture client sans détail interne.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(45);

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'proprietaire-a@test.local'),
  ('b0000000-0000-0000-0000-000000000001', 'proprietaire-b@test.local'),
  ('d0000000-0000-0000-0000-000000000001', 'operations@test.local'),
  ('d0000000-0000-0000-0000-000000000002', 'support@test.local'),
  ('d0000000-0000-0000-0000-000000000003', 'moderateur@test.local');
insert into public.staff_members (user_id, role) values
  ('d0000000-0000-0000-0000-000000000001', 'operations'),
  ('d0000000-0000-0000-0000-000000000002', 'support'),
  ('d0000000-0000-0000-0000-000000000003', 'moderator');

insert into public.organizations (id, slug, name) values
  ('0a000000-0000-0000-0000-00000000000a', 'entreprise-a', 'Entreprise A'),
  ('0b000000-0000-0000-0000-00000000000b', 'entreprise-b', 'Entreprise B'),
  ('0c000000-0000-0000-0000-00000000000c', 'entreprise-c', 'Entreprise C'),
  ('0d000000-0000-0000-0000-00000000000d', 'entreprise-d', 'Entreprise D'),
  ('0e000000-0000-0000-0000-00000000000e', 'entreprise-e', 'Entreprise E');
insert into public.organization_members (organization_id, user_id, role) values
  ('0a000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'owner'),
  ('0b000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'owner');

-- A : essai Business. B : Business mensuel, 20 jours restants. C : Starter
-- annuel, 100 jours restants. D : Business terminé il y a 3 jours (grâce).
-- E : Business terminé il y a 10 jours (version minimale).
insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end, trial_ends_at) values
  ('0a000000-0000-0000-0000-00000000000a', 'business', 'trial', 'trialing', now() - interval '3 days', now() + interval '11 days', now() + interval '11 days'),
  ('0b000000-0000-0000-0000-00000000000b', 'business', 'monthly', 'active', now() - interval '10 days', now() + interval '20 days', null),
  ('0c000000-0000-0000-0000-00000000000c', 'starter', 'annual', 'active', now() - interval '265 days', now() + interval '100 days', null),
  ('0d000000-0000-0000-0000-00000000000d', 'business', 'monthly', 'active', now() - interval '33 days', now() - interval '3 days', null),
  ('0e000000-0000-0000-0000-00000000000e', 'business', 'monthly', 'active', now() - interval '40 days', now() - interval '10 days', null);

create function pg_temp.as_user(p_id uuid, p_aal text default 'aal2') returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_id, 'role', 'authenticated', 'aal', p_aal)::text, true);
$$;
create function pg_temp.q(p_org uuid, p_plan text, p_period text, p_count int) returns jsonb
language sql as $$ select public.subscription_quote(p_org, p_plan, p_period::public.billing_period, p_count) $$;
-- Confirmation d'un aperçu affiché il y a p_age : now() est figé dans une
-- transaction, le temps écoulé est donc simulé en reculant le début affiché
-- (une prolongation part de l'échéance, elle ne bouge pas).
create function pg_temp.grant_after(p_org uuid, p_plan text, p_period text, p_count int, p_age interval) returns jsonb
language sql as $$
  select public.grant_subscription(p_org, p_plan, p_period::public.billing_period, p_count, 'orange_money', null, 'OM-123', 'Paiement reçu',
    q ->> 'kind', (q ->> 'starts_at')::timestamptz - case when q ->> 'kind' = 'extension' then interval '0' else p_age end, (q ->> 'current_id')::uuid)
    from (select pg_temp.q(p_org, p_plan, p_period, p_count) as q) x
$$;
create function pg_temp.grant(p_org uuid, p_plan text, p_period text, p_count int) returns jsonb
language sql as $$
  select pg_temp.grant_after(p_org, p_plan, p_period, p_count, interval '0')
$$;

-- -------------------------------------------------------------------- droits
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-000000000001');
select throws_ok($$ select pg_temp.grant('0a000000-0000-0000-0000-00000000000a', 'enterprise', 'annual', 1) $$,
  '42501', null, 'Le client ne peut pas activer d''offre');
select throws_ok($$ select public.admin_list_organizations() $$, '42501', null, 'Le client ne voit pas la liste de la console');
select is((select count(*) from public.subscription_grants)::int, 0, 'Le client ne lit pas l''historique interne des activations');
select throws_ok($$ update public.subscriptions set current_period_end = now() + interval '5 years' $$,
  '42501', null, 'Le client ne modifie pas son abonnement');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000002');
select throws_ok($$ select pg_temp.grant('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1) $$,
  '42501', null, 'Agent support : pas d''activation');
select ok((select count(*) from jsonb_array_elements(public.admin_list_organizations()) e where e ->> 'slug' like 'entreprise-_') = 5, 'Agent support : liste des entreprises en lecture');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000003');
select throws_ok($$ select pg_temp.q('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1) $$,
  '42501', null, 'Modérateur : pas d''activation');
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001', 'aal1');
select throws_ok($$ select pg_temp.grant('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1) $$,
  '42501', null, 'Sans double authentification : refus');

-- ------------------------------------------------------------------- aperçus
select pg_temp.as_user('d0000000-0000-0000-0000-000000000001');
select is(
  (select jsonb_build_object('kind', r ->> 'kind', 'amount', (r ->> 'amount')::int, 'debut', (r ->> 'starts_at')::timestamptz = now())
     from pg_temp.q('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1) r),
  '{"kind": "new", "amount": 10000, "debut": true}'::jsonb, 'Fin d''essai : nouvelle période dès maintenant, 10 000 FCFA');
select is((pg_temp.q('0a000000-0000-0000-0000-00000000000a', 'starter', 'annual', 2) ->> 'amount')::int, 57600, 'Annuel : −20 %, deux ans de Starter = 57 600 FCFA');
select is(
  (select jsonb_build_object('kind', r ->> 'kind', 'credit', (r ->> 'credit')::int, 'amount', (r ->> 'amount')::int)
     from pg_temp.q('0b000000-0000-0000-0000-00000000000b', 'enterprise', 'monthly', 1) r),
  '{"kind": "upgrade", "credit": 6575, "amount": 13425}'::jsonb,
  'Montée en gamme : 20 jours de Business mensuel déduits (10 000 × 12 / 365 × 20 = 6 575)');
select is(
  (select jsonb_build_object('credit', (r ->> 'credit')::int, 'amount', (r ->> 'amount')::int)
     from pg_temp.q('0c000000-0000-0000-0000-00000000000c', 'business', 'annual', 1) r),
  '{"credit": 7890, "amount": 88110}'::jsonb, 'Montée en gamme depuis un annuel : 100 jours de Starter déduits (28 800 / 365 × 100)');
select throws_ok($$ select pg_temp.q('0b000000-0000-0000-0000-00000000000b', 'starter', 'monthly', 1) $$,
  'P0001', 'downgrade_at_term', 'Descente refusée pendant une période payée');
select is(
  (select jsonb_build_object('kind', r ->> 'kind', 'debut', (r ->> 'starts_at')::timestamptz = now() - interval '3 days')
     from pg_temp.q('0d000000-0000-0000-0000-00000000000d', 'business', 'monthly', 1) r),
  '{"kind": "extension", "debut": true}'::jsonb, 'Délai de grâce : la prolongation part de l''échéance passée');
select throws_ok($$ select pg_temp.q('0a000000-0000-0000-0000-00000000000a', 'minimal', 'monthly', 1) $$,
  'P0001', 'invalid_plan', 'Offre « version minimale » impossible à activer');
select throws_ok($$ select pg_temp.q('0a000000-0000-0000-0000-00000000000a', 'business', 'trial', 1) $$,
  'P0001', 'invalid_period', 'Période d''essai impossible à activer');

-- ------------------------------------------------------------- activations
select throws_ok($$ select pg_temp.grant_after('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1, interval '2 hours') $$,
  'P0001', 'stale_preview', 'Aperçu affiché il y a plus d''une heure : refus');
select throws_ok($$ select public.grant_subscription('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1, 'cash', null, null, 'Renvoi', null, now(), null) $$,
  'P0001', 'stale_preview', 'Sans aperçu : refus');
select is(pg_temp.grant_after('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1, interval '5 minutes') ->> 'kind', 'new', 'A : activation confirmée 5 minutes après l''aperçu');
select throws_ok($$ select public.grant_subscription('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1, 'cash', null, null, 'Renvoi', 'new', now() - interval '5 minutes', null) $$,
  'P0001', 'stale_preview', 'Double envoi d''une première activation : refus');
select is(
  (select array_agg(billing_period::text || ':' || status::text order by current_period_start) from public.subscriptions
    where organization_id = '0a000000-0000-0000-0000-00000000000a'),
  array['trial:canceled', 'monthly:active'], 'A : essai clos, abonnement mensuel actif');
select is(pg_temp.grant('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 2) ->> 'kind', 'extension', 'A : prolongation de deux mois');
select is(
  (select current_period_end from public.subscriptions where organization_id = '0a000000-0000-0000-0000-00000000000a' and status = 'active'),
  now() + interval '3 months', 'A : échéance repoussée de deux mois après la première');
select throws_ok(
  $$ select public.grant_subscription('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1, 'cash', 10000, null, 'Double clic',
       'extension', now() + interval '1 month',
       (pg_temp.q('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1) ->> 'current_id')::uuid) $$,
  'P0001', 'stale_preview', 'Double envoi : l''échéance attendue ne correspond plus, refus');
select throws_ok(
  $$ select public.grant_subscription('0a000000-0000-0000-0000-00000000000a', 'business', 'monthly', 1, 'cash', 10000, null, '  ',
       'extension', now(), null) $$,
  'P0001', 'invalid_note', 'Motif obligatoire');

select throws_ok($$ select public.grant_subscription('0b000000-0000-0000-0000-00000000000b', 'enterprise', 'monthly', 1, 'cash', null, null, 'Renvoi', 'upgrade', now(), '0b000000-0000-0000-0000-0000000000ff') $$,
  'P0001', 'stale_preview', 'Abonnement remplacé par un autre agent depuis l''aperçu : refus');
select is(pg_temp.grant_after('0b000000-0000-0000-0000-00000000000b', 'enterprise', 'monthly', 1, interval '5 minutes') ->> 'kind', 'upgrade', 'B : montée en gamme confirmée 5 minutes après l''aperçu');
select throws_ok($$ select public.grant_subscription('0b000000-0000-0000-0000-00000000000b', 'enterprise', 'monthly', 1, 'cash', null, null, 'Renvoi', 'upgrade', now() - interval '5 minutes', null) $$,
  'P0001', 'stale_preview', 'Double envoi d''une montée en gamme : refus');
select is(
  (select jsonb_build_object('offre', plan_code, 'debut', current_period_start = now()) from public.subscriptions
    where organization_id = '0b000000-0000-0000-0000-00000000000b' and status = 'active'),
  '{"offre": "enterprise", "debut": true}'::jsonb, 'B : Enterprise actif immédiatement');
select is((select indicative_amount from public.subscription_grants where organization_id = '0b000000-0000-0000-0000-00000000000b'),
  13425, 'B : montant indicatif conservé avec l''activation');

select is(pg_temp.grant('0e000000-0000-0000-0000-00000000000e', 'starter', 'monthly', 1) ->> 'kind', 'new', 'E : réactivation après la version minimale');
select is(
  (select array_agg(status::text order by current_period_start) from public.subscriptions where organization_id = '0e000000-0000-0000-0000-00000000000e'),
  array['expired', 'active'], 'E : l''ancien abonnement passe « expiré », le nouveau est actif');

-- --------------------------------------------------------------- annulation
select throws_ok(
  format($$ select public.revoke_subscription_grant(%L, 'Erreur') $$,
    (select id from public.subscription_grants where organization_id = '0a000000-0000-0000-0000-00000000000a' and kind = 'new')),
  'P0001', 'not_latest', 'Seule la dernière activation peut être annulée');
select lives_ok(
  format($$ select public.revoke_subscription_grant(%L, 'Mauvaise durée') $$,
    (select id from public.subscription_grants where organization_id = '0a000000-0000-0000-0000-00000000000a' and kind = 'extension')),
  'Annulation de la prolongation');
select is(
  (select current_period_end from public.subscriptions where organization_id = '0a000000-0000-0000-0000-00000000000a' and status = 'active'),
  now() + interval '1 month', 'A : échéance revenue à sa valeur d''avant');
select lives_ok(
  format($$ select public.revoke_subscription_grant(%L, 'Mauvaise entreprise') $$,
    (select id from public.subscription_grants where organization_id = '0a000000-0000-0000-0000-00000000000a' and kind = 'new')),
  'Annulation de l''activation');
select is(
  (select array_agg(billing_period::text || ':' || status::text order by current_period_start) from public.subscriptions
    where organization_id = '0a000000-0000-0000-0000-00000000000a'),
  array['trial:trialing', 'monthly:canceled'], 'A : essai rétabli, abonnement annulé (rien n''est effacé)');
select is((select count(*) from public.subscription_grants where organization_id = '0a000000-0000-0000-0000-00000000000a' and revoked_at is not null)::int,
  2, 'Les activations annulées restent dans l''historique, avec leur motif');
reset role;

-- ------------------------------------------------------------------ états
select is((select count(*) from public.audit_log where action = 'subscription.granted' and actor_kind = 'staff' and organization_id::text ~ '^0[a-e]000000-')::int, 4,
  'Chaque activation est journalisée comme action de l''équipe');
select is((select count(*) from public.audit_log where action = 'subscription.grant_revoked' and actor_kind = 'staff' and organization_id::text ~ '^0[a-e]000000-')::int, 2,
  'Chaque annulation est journalisée');
select is(private.refresh_subscription_statuses(), 1, 'Tâche horaire : un abonnement passe en délai de grâce');
select is((select status::text from public.subscriptions where organization_id = '0d000000-0000-0000-0000-00000000000d'), 'past_due',
  'D : « en retard » pendant les 7 jours de grâce, page complète maintenue');
select is(private.effective_plan('0d000000-0000-0000-0000-00000000000d'), 'business', 'D : droits Business pendant la grâce');

-- ------------------------------------------------------------ lecture client
set local role authenticated;
select pg_temp.as_user('b0000000-0000-0000-0000-000000000001', 'aal1');
select is(
  (select jsonb_build_object('offre', r ->> 'plan', 'cles', (select array_agg(k order by k) from jsonb_object_keys(r -> 'history' -> 0) k))
     from public.get_my_subscription('0b000000-0000-0000-0000-00000000000b') r),
  '{"offre": "enterprise", "cles": ["billing_period", "created_at", "ends_at", "period_count", "plan_name", "starts_at"]}'::jsonb,
  'Client : son offre et l''historique, sans montant, moyen, référence, note ni agent');
select throws_ok($$ select public.get_my_subscription('0a000000-0000-0000-0000-00000000000a') $$,
  'P0001', 'not_found', 'Client : pas d''accès à l''abonnement d''une autre entreprise');
reset role;

select * from finish();
rollback;
