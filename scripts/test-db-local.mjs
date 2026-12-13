#!/usr/bin/env node
// Tests de base de données sans Docker : Postgres embarqué (PGlite) + pgTAP.
//
// Ce script reproduit le strict nécessaire de Supabase (rôles anon, authenticated,
// service_role ; schéma auth ; auth.uid() et auth.jwt()), applique les migrations
// de supabase/migrations puis exécute les tests de supabase/tests.
//
// C'est une vérification rapide sur le poste. Elle ne remplace pas les tests sur un
// vrai Supabase (`npm run test:db:remote` et l'intégration continue), qui font foi.

import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { citext } from '@electric-sql/pglite/contrib/citext'
import { pgtap } from '@electric-sql/pglite-pgtap'

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const migrationsDir = join(root, 'supabase', 'migrations')
const testsDir = join(root, 'supabase', 'tests')
const only = process.argv.slice(2)

const SUPABASE_SHIM = `
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
-- Droits par défaut d'une installation Supabase neuve (CLI, nouveau projet) : tout, à tous.
-- Cas le plus permissif : chaque migration doit retirer ce qu'elle ne veut pas donner.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create schema auth;
create schema extensions;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;

create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid
$$;
grant execute on all functions in schema auth to anon, authenticated, service_role;

-- Stockage : le strict nécessaire pour tester les politiques (Supabase Storage).
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text not null,
  owner uuid,
  created_at timestamptz default now(),
  unique (bucket_id, name)
);
alter table storage.objects enable row level security;
grant select, insert, update, delete on storage.objects to authenticated, service_role;
grant select on storage.buckets to authenticated, service_role;

-- Comme un projet hébergé récent : aucun droit de lecture ou d'écriture
-- accordé par défaut aux rôles de l'API. Chaque migration déclare les siens.
`

function sqlFiles(dir) {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
}

function rowsToTap(results) {
  const lines = []
  for (const result of results) {
    for (const row of result.rows ?? []) {
      const values = Object.values(row)
      if (values.length === 1 && typeof values[0] === 'string') lines.push(values[0])
    }
  }
  return lines
}

async function freshDatabase() {
  const db = new PGlite({ extensions: { citext, pgtap } })
  await db.exec(SUPABASE_SHIM)
  for (const file of sqlFiles(migrationsDir)) {
    try {
      await db.exec(readFileSync(join(migrationsDir, file), 'utf8'))
    } catch (error) {
      throw new Error(`Migration ${file} : ${error.message}`)
    }
  }
  return db
}

let failed = 0
let passed = 0
const files = sqlFiles(testsDir).filter((f) => only.length === 0 || only.some((o) => f.includes(o)))

for (const file of files) {
  const db = await freshDatabase()
  let lines
  try {
    lines = rowsToTap(await db.exec(readFileSync(join(testsDir, file), 'utf8')))
  } catch (error) {
    failed++
    console.log(`\n✗ ${file}\n  Erreur SQL : ${error.message}`)
    await db.close()
    continue
  }
  await db.close()
  const failures = lines.filter((l) => l.startsWith('not ok'))
  const oks = lines.filter((l) => l.startsWith('ok'))
  const planned = Number((lines.find((l) => /^1\.\.\d+/.test(l)) ?? '1..0').split('..')[1])
  const complete = oks.length + failures.length === planned
  if (failures.length === 0 && complete) {
    passed++
    console.log(`✓ ${file} (${oks.length} assertions)`)
  } else {
    failed++
    console.log(`\n✗ ${file} (${oks.length}/${planned} réussies)`)
    for (const l of lines.filter((l) => l.startsWith('not ok') || l.startsWith('#'))) console.log(`  ${l}`)
  }
}

console.log(`\n${passed} fichier(s) réussi(s), ${failed} en échec.`)
console.log('Rappel : vérification locale (PGlite). Les tests sur Supabase font foi.')
process.exit(failed === 0 ? 0 : 1)
