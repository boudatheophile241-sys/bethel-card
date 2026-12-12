-- =============================================================================
-- Bethel Card — Droits par défaut des nouvelles tables
--
-- Sur les projets hébergés, chaque table créée reçoit encore automatiquement,
-- pour les rôles de l'API, les droits REFERENCES, TRIGGER et MAINTAIN. Ils ne
-- donnent pas accès aux données, mais le principe du moindre privilège et le
-- test 001_rls_couverture les refusent pour les visiteurs (anon).
-- On retire ces droits par défaut pour toutes les tables futures, puis on
-- nettoie les tables existantes. Chaque migration continue de déclarer
-- explicitement les droits utiles (ADR 0011).
-- =============================================================================

alter default privileges for role postgres in schema public revoke all on tables from anon;
alter default privileges for role postgres in schema public revoke references, trigger, maintain on tables from authenticated, service_role;

revoke all on all tables in schema public from anon;
grant select on public.countries, public.plans, public.plan_entitlements to anon;

revoke references, trigger, maintain on all tables in schema public from authenticated, service_role;
