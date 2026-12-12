#!/usr/bin/env node
// Tests pgTAP sur le projet Supabase relié (supabase link), sans Docker.
//
// `supabase test db --remote` exige Docker (pg_prove tourne dans un conteneur).
// Ici, chaque fichier de supabase/tests est envoyé avec `supabase db query`.
// La transaction du test n'est jamais validée : la dernière instruction lit les
// résultats de pgTAP, puis la connexion se ferme et Postgres annule tout.
// Aucune donnée de test ne reste dans la base.

import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
const testsDir = join(root, 'supabase', 'tests')
const only = process.argv.slice(2)
const cli = join(root, 'node_modules', 'supabase', 'dist', 'supabase.js')
const work = mkdtempSync(join(tmpdir(), 'bethel-tests-'))

// Les assertions pgTAP renvoient des lignes TAP ; on les recueille dans une
// table temporaire, puis la dernière instruction les renvoie avec les compteurs.
const ASSERTIONS = 'plan|ok|is|isnt|is_empty|isnt_empty|results_eq|throws_ok|throws_like|lives_ok'
const CAPTURE = new RegExp(`^select (${ASSERTIONS})\\(`, 'gm')

const RESULTS = `
select
  _get('plan') as planned,
  coalesce(_get('curr_test'), 0) as run,
  coalesce(_get('failed'), 0) as failed,
  (select string_agg(line, E'\\n' order by id) from __bethel_tap where line !~ '^(ok|1\\.\\.)') as details;
`

function prepare(sql) {
  const body = sql.replace(/select\s+\*\s+from\s+finish\(\)\s*;\s*rollback\s*;\s*$/i, '')
  if (body === sql) throw new Error('fin de fichier inattendue (attendu : finish() puis rollback)')
  const captured = body
    .replace(/(set local search_path = extensions, public;)/, '$1\ncreate temp table __bethel_tap (id serial, line text);\ngrant all on __bethel_tap, __bethel_tap_id_seq to public;')
    .replace(CAPTURE, 'insert into __bethel_tap (line) select $1(')
  return `${captured}\n${RESULTS}`
}

function runQuery(file) {
  // Appel direct de la CLI par Node (pas de shell : chemins et arguments passés tels quels).
  const out = execFileSync(process.execPath, [cli, 'db', 'query', '--remote', '--yes', '-f', file], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const json = JSON.parse(out.slice(out.indexOf('{')))
  if (json.error) throw new Error(json.error.message)
  return json.rows?.[0]
}

let failed = 0
let total = 0
const files = readdirSync(testsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort()
  .filter((f) => only.length === 0 || only.some((o) => f.includes(o)))

for (const name of files) {
  const tmp = join(work, name)
  try {
    writeFileSync(tmp, prepare(readFileSync(join(testsDir, name), 'utf8')))
    const row = runQuery(tmp)
    const planned = Number(row.planned)
    const run = Number(row.run)
    const bad = Number(row.failed)
    total += run
    if (bad === 0 && run === planned) {
      console.log(`✓ ${name} (${run} assertions)`)
    } else {
      failed++
      console.log(`\n✗ ${name} (${run - bad}/${planned} réussies)`)
      for (const line of String(row.details ?? '').split('\n')) if (line) console.log(`  ${line}`)
    }
  } catch (error) {
    failed++
    console.log(`\n✗ ${name}\n  Erreur : ${error.stdout || error.message}`)
  }
}

rmSync(work, { recursive: true, force: true })
console.log(`\n${files.length - failed} fichier(s) réussi(s), ${failed} en échec, ${total} assertions.`)
process.exit(failed === 0 ? 0 : 1)
