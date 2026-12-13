-- =============================================================================
-- Bethel Card — Supports : droits du serveur (convention du projet, test 001)
--
-- Le serveur (clé de service) lit et écrit chaque table. Les gardes restent en
-- place : l'historique refuse toute modification ou suppression, et un support
-- n'est jamais supprimé (déclencheurs de 20261213000700).
-- =============================================================================

grant insert, update on public.support_batches, public.supports to service_role;
grant insert on public.support_events to service_role;
