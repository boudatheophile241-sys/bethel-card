import Link from 'next/link'
import { Suspense } from 'react'
import { requireStaff } from '@/lib/auth/guards'
import { FLAG_LABELS, REPORT_LABELS, SOURCE_LABELS } from '@/lib/moderation/labels'
import { createClient } from '@/lib/supabase/server'
import { DismissForm } from './forms'

// Console : signalements des visiteurs et alertes automatiques (étape 6b).

type Common = { id: string; status: string; created_at: string; org_id: string; org_name: string; org_slug: string; org_status: string }
type Queue = {
  reports: (Common & { category: string; message: string; reporter_contact: string | null })[]
  flags: (Common & { source: string; reason: string; match: string })[]
}
const FILTERS = [
  ['open', 'À traiter'],
  ['actioned', 'Mesure prise'],
  ['ignored', 'Sans suite'],
] as const
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Ouagadougou' })
const STATUS: Record<string, string> = { suspended: ' · page suspendue', deleted: ' · page supprimée' }

function OrgLine({ item, origin }: { item: Common; origin: string }) {
  return (
    <p className="text-[13px] text-ardoise">
      <Link href={`/admin/entreprises/${item.org_id}?${origin}=${item.id}#moderation`} className="font-semibold text-vert-profond underline-offset-4 hover:underline">
        {item.org_name}
      </Link>{' '}
      · {dateFormat.format(new Date(item.created_at))}
      {STATUS[item.org_status] ?? ''}
    </p>
  )
}

function Actions({ item, kind, origin }: { item: Common; kind: 'report' | 'flag'; origin: string }) {
  if (item.status !== 'open') return null
  return (
    <div className="mt-3 flex flex-wrap items-start gap-2">
      <Link href={`/admin/entreprises/${item.org_id}?${origin}=${item.id}#moderation`} className="inline-flex min-h-11 items-center rounded-xl bg-vert px-5 text-[15px] font-semibold text-white hover:bg-vert-profond">
        Prendre une mesure
      </Link>
      <DismissForm kind={kind} id={item.id} />
    </div>
  )
}

async function QueueList({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  await requireStaff()
  const { etat = 'open' } = await searchParams
  const status = FILTERS.some(([v]) => v === etat) ? etat : 'open'
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_moderation_queue', { p_status: status })
  if (error) return <p className="text-[15px] text-ardoise">{error.code === '42501' ? 'Réservé aux rôles « modérateur » et « super-administrateur ».' : 'Liste indisponible. Réessayez.'}</p>
  const { reports, flags } = data as Queue
  return (
    <>
      <nav aria-label="Filtres" className="flex gap-2 overflow-x-auto">
        {FILTERS.map(([v, label]) => (
          <Link key={v} href={`/admin/moderation?etat=${v}`} aria-current={v === status ? 'page' : undefined} className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-xl border px-4 text-sm font-semibold ${v === status ? 'border-vert bg-brume text-vert-profond' : 'border-bordure bg-white text-ardoise'}`}>
            {label}
          </Link>
        ))}
      </nav>
      <section aria-labelledby="signalements" className="flex flex-col gap-2">
        <h2 id="signalements" className="font-titre text-lg font-semibold">
          Signalements ({reports.length})
        </h2>
        {reports.length === 0 ? <p className="text-[15px] text-ardoise">Aucun signalement.</p> : null}
        {reports.map((r) => (
          <article key={r.id} className="rounded-2xl border border-bordure bg-white p-4">
            <h3 className="font-semibold">{REPORT_LABELS[r.category]}</h3>
            <OrgLine item={r} origin="signalement" />
            <p className="mt-2 whitespace-pre-line break-words text-[15px]">{r.message}</p>
            {r.reporter_contact ? <p className="mt-1 break-words text-[13px] text-ardoise">Contact laissé : {r.reporter_contact}</p> : null}
            <Actions item={r} kind="report" origin="signalement" />
          </article>
        ))}
      </section>
      <section aria-labelledby="alertes" className="flex flex-col gap-2">
        <h2 id="alertes" className="font-titre text-lg font-semibold">
          Alertes automatiques ({flags.length})
        </h2>
        {flags.length === 0 ? <p className="text-[15px] text-ardoise">Aucune alerte.</p> : null}
        {flags.map((f) => (
          <article key={f.id} className="rounded-2xl border border-bordure bg-white p-4">
            <h3 className="font-semibold">{FLAG_LABELS[f.reason]}</h3>
            <OrgLine item={f} origin="alerte" />
            <p className="mt-2 break-words text-[15px]">
              {SOURCE_LABELS[f.source]} : « {f.match} »
            </p>
            <Actions item={f} kind="flag" origin="alerte" />
          </article>
        ))}
      </section>
    </>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Modération</h1>
        <p className="mt-1 text-[15px] text-ardoise">Les alertes automatiques ne bloquent rien : c’est à vous de juger.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
        <QueueList searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
