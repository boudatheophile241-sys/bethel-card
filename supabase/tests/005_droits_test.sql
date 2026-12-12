-- Droits effectifs : essai, offre active, délai de grâce de 7 jours, expiration,
-- dérogations (ADR 0002, 0003, 0010).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

insert into public.organizations (id, slug, name) values
  ('00000000-0000-0000-0000-000000000e01', 'essai-en-cours', 'Essai en cours'),
  ('00000000-0000-0000-0000-000000000e02', 'essai-termine', 'Essai terminé'),
  ('00000000-0000-0000-0000-000000000e03', 'starter-actif', 'Starter actif'),
  ('00000000-0000-0000-0000-000000000e04', 'starter-grace', 'Starter en grâce'),
  ('00000000-0000-0000-0000-000000000e05', 'starter-expire', 'Starter expiré'),
  ('00000000-0000-0000-0000-000000000e06', 'enterprise-actif', 'Enterprise actif'),
  ('00000000-0000-0000-0000-000000000e07', 'sans-abonnement', 'Sans abonnement');

insert into public.subscriptions (organization_id, plan_code, billing_period, status, current_period_start, current_period_end, trial_ends_at) values
  ('00000000-0000-0000-0000-000000000e01', 'business', 'trial', 'trialing', now() - interval '2 days', now() + interval '12 days', now() + interval '12 days'),
  ('00000000-0000-0000-0000-000000000e02', 'business', 'trial', 'trialing', now() - interval '15 days', now() - interval '1 day', now() - interval '1 day'),
  ('00000000-0000-0000-0000-000000000e03', 'starter', 'monthly', 'active', now() - interval '10 days', now() + interval '20 days', null),
  ('00000000-0000-0000-0000-000000000e04', 'starter', 'monthly', 'past_due', now() - interval '33 days', now() - interval '3 days', null),
  ('00000000-0000-0000-0000-000000000e05', 'starter', 'monthly', 'past_due', now() - interval '38 days', now() - interval '8 days', null),
  ('00000000-0000-0000-0000-000000000e06', 'enterprise', 'annual', 'active', now() - interval '10 days', now() + interval '355 days', null);

insert into public.entitlement_overrides (organization_id, key, value, reason, expires_at) values
  ('00000000-0000-0000-0000-000000000e03', 'max_supports', '10', 'pilote', null),
  ('00000000-0000-0000-0000-000000000e03', 'max_projects', '50', 'ancien geste', now() - interval '1 day');

select plan(12);

select is(private.effective_plan('00000000-0000-0000-0000-000000000e01'), 'business', 'Essai en cours : Business');
select is(private.entitlement('00000000-0000-0000-0000-000000000e01', 'max_profiles'), '5'::jsonb, 'Essai : 5 fiches');
select is(private.effective_plan('00000000-0000-0000-0000-000000000e02'), 'minimal', 'Essai terminé : version minimale (pas de grâce)');
select is(private.entitlement('00000000-0000-0000-0000-000000000e02', 'org_page'), '"minimal"'::jsonb, 'Essai terminé : page minimale');
select is(private.effective_plan('00000000-0000-0000-0000-000000000e03'), 'starter', 'Starter actif');
select is(private.entitlement('00000000-0000-0000-0000-000000000e03', 'max_supports'), '10'::jsonb, 'Une dérogation remplace le droit de l''offre');
select is(private.entitlement('00000000-0000-0000-0000-000000000e03', 'max_projects'), '6'::jsonb, 'Une dérogation expirée est ignorée');
select is(private.effective_plan('00000000-0000-0000-0000-000000000e04'), 'starter', 'Échéance dépassée de 3 jours : délai de grâce, offre maintenue');
select is(private.effective_plan('00000000-0000-0000-0000-000000000e05'), 'minimal', 'Échéance dépassée de 8 jours : version minimale');
select is(private.entitlement('00000000-0000-0000-0000-000000000e05', 'lead_form'), 'false'::jsonb, 'Version minimale : pas de formulaire de devis');
select is(private.entitlement('00000000-0000-0000-0000-000000000e06', 'max_profiles'), 'null'::jsonb, 'Enterprise : fiches illimitées (null)');
select is(private.effective_plan('00000000-0000-0000-0000-000000000e07'), 'minimal', 'Sans abonnement : version minimale');

select * from finish();
rollback;
