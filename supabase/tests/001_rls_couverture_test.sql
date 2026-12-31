-- Couverture : chaque table du schéma public a la RLS activée, et anon n'a de
-- privilèges que sur les référentiels publics. Ce test échoue automatiquement
-- si une table future oublie sa RLS (critère de sortie de l'étape 1).
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = extensions, public;

select plan(6);

select is(
  (
    select coalesce(array_agg(c.relname::text order by c.relname), '{}')
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not c.relrowsecurity
  ),
  '{}'::text[],
  'Toutes les tables du schéma public ont la RLS activée'
);

select is(
  (
    select coalesce(array_agg(distinct table_name::text order by table_name::text), '{}')
    from information_schema.role_table_grants
    where grantee = 'anon'
      and table_schema = 'public'
      and table_name not in ('countries', 'plans', 'plan_entitlements')
  ),
  '{}'::text[],
  'anon n''a aucun privilège hors des référentiels publics'
);

select is(
  (
    select coalesce(array_agg(distinct privilege_type::text order by privilege_type::text), '{}')
    from information_schema.role_table_grants
    where grantee = 'anon'
      and table_schema = 'public'
      and table_name in ('countries', 'plans', 'plan_entitlements')
  ),
  array['SELECT']::text[],
  'anon ne peut que lire les référentiels publics'
);

select is(
  (
    select coalesce(array_agg(distinct privilege_type::text order by privilege_type::text), '{}')
    from information_schema.role_table_grants
    where grantee in ('authenticated', 'service_role')
      and table_schema = 'public'
      and table_name = 'audit_log'
      and privilege_type in ('UPDATE', 'DELETE', 'TRUNCATE')
  ),
  '{}'::text[],
  'Personne ne peut modifier, supprimer ou vider le journal d''audit'
);

-- Les projets hébergés n'accordent plus de droits par défaut : chaque table
-- doit déclarer les siens (migration 20261212000400).
select is(
  (
    select coalesce(array_agg(c.relname::text order by c.relname), '{}')
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and c.relname not in ('email_verifications', 'rate_limits', 'notification_outbox', 'analytics_events', 'analytics_seen', 'analytics_daily', 'storage_purge')
      and not has_table_privilege('authenticated', c.oid, 'SELECT')
  ),
  '{}'::text[],
  'authenticated peut lire chaque table métier (la RLS filtre les lignes)'
);

select is(
  (
    select coalesce(array_agg(c.relname::text order by c.relname), '{}')
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind in ('r', 'p')
      and not (has_table_privilege('service_role', c.oid, 'SELECT')
               and has_table_privilege('service_role', c.oid, 'INSERT'))
  ),
  '{}'::text[],
  'Le serveur (service_role) peut lire et écrire chaque table'
);

select * from finish();
rollback;
