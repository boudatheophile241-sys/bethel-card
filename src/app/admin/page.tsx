import Link from 'next/link'
import { Suspense } from 'react'
import { Bars, Figure } from '@/components/stats'
import { requireStaff } from '@/lib/auth/guards'
import { formatDay } from '@/lib/content/dates'
import { formatXof } from '@/lib/content/format'
import { createClient } from '@/lib/supabase/server'
import { Loading, PageTitle, Unavailable } from './parts'

// Console : vue générale (étape 6c). Lecture pour toute l'équipe.

type Dashboard = {
  organizations: number
  new_7_days: number
  by_plan: Partial<Record<string, number>>
  expiring: number
  open_signals: number
  pending_verifications: number
  support_sessions: number
  revenue_month: number
  revenue_previous_month: number
  recent: { id: string; name: string; city: string | null; created_at: string }[]
}

async function Overview() {
  await requireStaff()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_dashboard')
  if (error || !data) return <Unavailable />
  const d = data as Dashboard
  const todo = [
    { n: d.open_signals, label: 'signalements et alertes à traiter', href: '/admin/moderation' },
    { n: d.pending_verifications, label: 'demandes de badge à examiner', href: '/admin/verifications' },
    { n: d.expiring, label: 'accès qui se terminent sous 7 jours', href: '/admin/entreprises?filtre=expiring' },
    { n: d.support_sessions, label: 'clients qui ont ouvert le mode support', href: '/admin/support' },
  ].filter((t) => t.n > 0)

  return (
    <>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">À traiter</h2>
        {todo.length === 0 ? <p className="text-[15px] text-ardoise">Rien pour le moment.</p> : null}
        <ul className="flex flex-col gap-2">
          {todo.map((t) => (
            <li key={t.href}>
              <Link href={t.href} className="flex min-h-11 items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3 text-[15px] hover:border-vert">
                <span className="font-titre text-xl font-semibold text-vert-profond tabular-nums">{t.n}</span>
                {t.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <dl className="grid grid-cols-2 gap-2.5">
        <Figure label="Entreprises" value={d.organizations} hint="inscrites" />
        <Figure label="Nouvelles" value={d.new_7_days} hint="sur 7 jours" />
      </dl>

      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Offres en cours</h2>
        <Bars
          rows={[
            ['Essai gratuit', d.by_plan.trial ?? 0],
            ['Starter', d.by_plan.starter ?? 0],
            ['Business', d.by_plan.business ?? 0],
            ['Enterprise', d.by_plan.enterprise ?? 0],
            ['Version minimale', d.by_plan.minimal ?? 0],
          ]}
        />
      </section>

      <section className="rounded-2xl border border-bordure bg-white p-5">
        <h2 className="font-titre text-lg font-semibold">Montants notés</h2>
        <p className="mt-1 text-[13px] text-ardoise">Saisis par l’équipe à chaque activation, encaissés en dehors de l’application. À rapprocher de vos relevés.</p>
        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-[13px] text-ardoise">Ce mois-ci</dt>
            <dd className="font-titre text-xl font-semibold">{formatXof(d.revenue_month)}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-ardoise">Le mois dernier</dt>
            <dd className="font-titre text-xl font-semibold">{formatXof(d.revenue_previous_month)}</dd>
          </div>
        </dl>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Dernières inscriptions</h2>
        <ul className="flex flex-col gap-2">
          {d.recent.map((o) => (
            <li key={o.id}>
              <Link href={`/admin/entreprises/${o.id}`} className="flex min-h-11 items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3 text-sm hover:border-vert">
                <span className="min-w-0 grow truncate font-semibold">{o.name}</span>
                <span className="shrink-0 text-ardoise">
                  {o.city ? `${o.city} · ` : ''}
                  {formatDay(o.created_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Vue générale" />
      <Suspense fallback={<Loading />}>
        <Overview />
      </Suspense>
    </div>
  )
}
