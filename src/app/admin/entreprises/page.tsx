import Link from 'next/link'
import { Suspense } from 'react'
import { requireStaff } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { PERIOD_LABELS, PLAN_NAMES } from '@/lib/subscriptions/labels'

// Console : entreprises (étape 6a). Lecture pour toute l'équipe.

type Row = {
  id: string
  name: string
  slug: string
  status: 'active' | 'suspended' | 'deleted'
  city: string | null
  plan: string
  billing_period: string | null
  access_until: string | null
}
type Search = Promise<{ q?: string; filtre?: string }>

const FILTERS = [
  ['all', 'Toutes'],
  ['expiring', 'Fin d’accès sous 7 jours'],
  ['trial', 'En essai'],
  ['paid', 'Payantes'],
  ['minimal', 'Version minimale'],
] as const
const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Ouagadougou' })

async function List({ searchParams }: { searchParams: Search }) {
  await requireStaff()
  const { q = '', filtre = 'all' } = await searchParams
  const filter = FILTERS.some(([v]) => v === filtre) ? filtre : 'all'
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_list_organizations', { p_search: q.slice(0, 80) || null, p_filter: filter })
  const rows = (data ?? []) as Row[]

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Entreprises</h1>
        <p className="mt-1 text-[15px] text-ardoise">Offre en cours et fin d’accès (délai de grâce compris). Ouvrez une fiche pour activer ou prolonger une offre.</p>
      </div>

      <form className="flex gap-2" role="search">
        <input type="hidden" name="filtre" value={filter} />
        <label htmlFor="q" className="sr-only">
          Rechercher une entreprise
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Nom ou adresse"
          className="h-11 min-w-0 grow rounded-xl border border-bordure bg-white px-3.5 text-[15px]"
        />
        <button type="submit" className="min-h-11 rounded-xl border border-bordure bg-white px-4 text-[15px] font-semibold">
          Rechercher
        </button>
      </form>

      <nav aria-label="Filtres" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map(([v, label]) => (
          <Link
            key={v}
            href={`/admin/entreprises?filtre=${v}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
            aria-current={filter === v ? 'page' : undefined}
            className={`flex h-11 shrink-0 items-center rounded-full border-[1.5px] px-3.5 text-[13px] whitespace-nowrap ${
              filter === v ? 'border-encre bg-encre font-semibold text-white' : 'border-bordure bg-white font-medium text-encre'
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>

      {error ? <p className="text-[15px] text-ardoise">Liste indisponible.</p> : null}
      {!error && rows.length === 0 ? <p className="text-[15px] text-ardoise">Aucune entreprise.</p> : null}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.id}>
            <Link href={`/admin/entreprises/${r.id}`} className="flex items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3 hover:border-vert">
              <span className="flex min-w-0 grow flex-col">
                <span className="truncate font-semibold">
                  {r.name}
                  {r.status === 'suspended' ? <span className="ml-2 text-[13px] font-semibold text-erreur">Suspendue</span> : null}
                </span>
                <span className="truncate text-[13px] text-ardoise">
                  /{r.slug}
                  {r.city ? ` · ${r.city}` : ''}
                </span>
              </span>
              <span className="shrink-0 text-right text-sm">
                <span className="block font-semibold">
                  {r.plan === 'minimal' ? PLAN_NAMES.minimal : `${PLAN_NAMES[r.plan] ?? r.plan}${r.billing_period ? ` · ${PERIOD_LABELS[r.billing_period]}` : ''}`}
                </span>
                <span className="block text-ardoise">{r.access_until ? `jusqu’au ${dateFormat.format(new Date(r.access_until))}` : '—'}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <List searchParams={searchParams} />
    </Suspense>
  )
}
