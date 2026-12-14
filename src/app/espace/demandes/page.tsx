import Link from 'next/link'
import { Suspense } from 'react'
import { ACTION_PATHS, Stroke } from '@/components/public/stroke'
import { requireOrgRole } from '@/lib/auth/guards'
import { getEntitlements } from '@/lib/content/server'
import { LEAD_STATUSES, STATUS_CLASSES, STATUS_LABELS, inboxLevel, isLeadStatus, type LeadStatus } from '@/lib/leads/labels'
import { createClient } from '@/lib/supabase/server'

// Boîte de réception des demandes (étape 5b). Lecture sous la RLS : seuls le
// propriétaire et les administrateurs voient les demandes de l'entreprise.

type Row = {
  id: string
  name: string | null
  status: LeadStatus
  created_at: string
  first_response_at: string | null
  anonymized_at: string | null
  services: { title: string } | null
}

type Search = Promise<{ statut?: string | string[] }>

const dateFr = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { timeZone: 'Africa/Ouagadougou', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

async function Leads({ searchParams }: { searchParams: Search }) {
  const membership = await requireOrgRole(['owner', 'admin'])
  const supabase = await createClient()
  const raw = (await searchParams).statut
  const filter = isLeadStatus(raw) ? raw : null

  let query = supabase
    .from('leads')
    .select('id, name, status, created_at, first_response_at, anonymized_at, services(title)')
    .eq('organization_id', membership.organizationId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (filter) query = query.eq('status', filter)
  else query = query.neq('status', 'archived')

  const [{ data }, entitlements, { data: unread }] = await Promise.all([
    query,
    getEntitlements(supabase, membership.organizationId),
    supabase.from('notifications').select('lead_id').eq('organization_id', membership.organizationId).is('read_at', null),
  ])
  const rows = (data ?? []) as unknown as Row[]
  const level = inboxLevel(entitlements.value('lead_inbox'))
  const unreadLeads = new Set(((unread ?? []) as { lead_id: string | null }[]).map((n) => n.lead_id))

  const chip = (on: boolean) =>
    `flex h-11 shrink-0 items-center rounded-full border-[1.5px] px-3.5 text-[13px] whitespace-nowrap ${
      on ? 'border-encre bg-encre font-semibold text-white' : 'border-bordure bg-white font-medium text-encre'
    }`

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-titre text-2xl font-semibold">Demandes</h1>
          <p className="mt-1 text-[15px] text-ardoise">Les demandes de devis envoyées depuis votre page.</p>
          {level === 'readonly' && (
            <p className="mt-1 text-[13px] font-medium text-nouveau">
              Votre offre a expiré : vos demandes restent consultables et exportables, mais ne peuvent plus être modifiées.
            </p>
          )}
        </div>
        {rows.length > 0 && (
          // Fichier à télécharger (route serveur), pas une page : lien classique.
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a
            href="/espace/demandes/export"
            className="flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-bordure bg-white px-4 text-sm font-semibold text-encre hover:border-vert"
          >
            Exporter (CSV)
          </a>
        )}
      </div>

      {level === 'full' && (
        <nav aria-label="Filtrer par statut" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          <Link href="/espace/demandes" className={chip(!filter)} aria-current={!filter ? 'page' : undefined}>
            En cours de traitement
          </Link>
          {LEAD_STATUSES.map((s) => (
            <Link key={s} href={`/espace/demandes?statut=${s}`} className={chip(filter === s)} aria-current={filter === s ? 'page' : undefined}>
              {STATUS_LABELS[s]}
            </Link>
          ))}
        </nav>
      )}

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-bordure bg-white p-5 text-[15px] text-ardoise">
          {filter
            ? 'Aucune demande avec ce statut.'
            : 'Aucune demande pour l’instant. Elles arrivent ici quand un visiteur remplit le formulaire « Demander un devis » de votre page.'}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Link
                href={`/espace/demandes/${r.id}`}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3 hover:border-vert"
              >
                <span className="flex min-w-0 grow flex-col">
                  <span className="flex flex-wrap items-center gap-2">
                    {unreadLeads.has(r.id) && <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-vert" aria-label="Non lue" />}
                    <span className="break-words text-[15px] font-semibold">{r.anonymized_at ? 'Demande effacée' : r.name}</span>
                    {level === 'full' ? (
                      <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS_CLASSES[r.status]}`}>{STATUS_LABELS[r.status]}</span>
                    ) : (
                      <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${r.first_response_at ? STATUS_CLASSES.converted : STATUS_CLASSES.new}`}>
                        {r.first_response_at ? 'Répondu' : 'Sans réponse'}
                      </span>
                    )}
                  </span>
                  <span className="text-[13px] text-ardoise">
                    {r.services?.title ?? 'Sans service précisé'} · {dateFr(r.created_at)}
                  </span>
                </span>
                <Stroke path={ACTION_PATHS.next} className="h-5 w-5 shrink-0 text-ardoise" width={2} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Leads searchParams={searchParams} />
    </Suspense>
  )
}
