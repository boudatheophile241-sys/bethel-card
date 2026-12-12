-- =============================================================================
-- Bethel Card — Droits explicites sur les tables
--
-- Les projets Supabase hébergés récents n'accordent plus automatiquement
-- SELECT / INSERT / UPDATE / DELETE aux rôles de l'API sur les nouvelles tables.
-- Les migrations précédentes comptaient sur ces droits par défaut (présents en
-- local) : on les écrit désormais explicitement, table par table.
-- Règle pour la suite : chaque nouvelle table déclare ses propres droits.
-- =============================================================================

-- ------------------------------------------------------------- authenticated
-- Lecture : la RLS filtre ensuite les lignes (membre, propriétaire, staff…).
-- Les écritures restent celles déjà accordées colonne par colonne (socle).
grant select on
  public.countries,
  public.plans,
  public.plan_entitlements,
  public.reserved_slugs,
  public.user_accounts,
  public.organizations,
  public.organization_members,
  public.staff_members,
  public.entitlement_overrides,
  public.subscriptions,
  public.audit_log
to authenticated;

-- -------------------------------------------------------------- service_role
-- Clé secrète, côté serveur uniquement, pour des opérations précises
-- (CLAUDE.md § 4 ; liste dans src/lib/supabase/service.ts).
grant select, insert, update, delete on
  public.countries,
  public.plans,
  public.plan_entitlements,
  public.reserved_slugs,
  public.user_accounts,
  public.organizations,
  public.organization_members,
  public.staff_members,
  public.entitlement_overrides,
  public.subscriptions,
  public.email_verifications
to service_role;

-- Journal d'audit : ajout et lecture seulement.
grant select, insert on public.audit_log to service_role;

grant usage, select on all sequences in schema public to service_role;

-- Personne ne vide une table par l'API.
revoke truncate on all tables in schema public from anon, authenticated, service_role;
