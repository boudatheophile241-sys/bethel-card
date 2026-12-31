import { Suspense } from 'react'
import { Bars, DayChart, Figure } from '@/components/stats'
import { requireStaff } from '@/lib/auth/guards'
import { period } from '@/lib/console/labels'
import { LEAD_STATUSES, STATUS_LABELS } from '@/lib/leads/labels'
import { PLAN_NAMES } from '@/lib/subscriptions/labels'
import { createClient } from '@/lib/supabase/server'
import { Loading, OrgCounts, PageTitle, PeriodChips, Unavailable } from '../parts'

// Console : volume de demandes (étape 6c). Des nombres seulement (ADR 0007).

type Volumes = {
  total: number
  by_status: Partial<Record<string, number>>
  by_plan: Partial<Record<string, number>>
  by_day: { day: string; count: number }[]
  by_org: { id: string; name: string; count: number; converted: number }[]
}
type Search = Promise<{ jours?: string | string[] }>

async function Volumes({ searchParams }: { searchParams: Search }) {
  await requireStaff()
  const days = period((await searchParams).jours)
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_lead_volumes', { p_days: days })
  if (error || !data) return <Unavailable />
  const v = data as Volumes
  return (
    <>
      <PeriodChips path="/admin/demandes" days={days} />
      <dl className="grid grid-cols-2 gap-2.5">
        <Figure label="Demandes" value={v.total} hint={`reçues en ${days} jours`} />
        <Figure label="Converties" value={v.by_status.converted ?? 0} hint="d’après le statut donné par le client" />
      </dl>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Par jour</h2>
        <DayChart label={`Demandes par jour sur ${days} jours`} days={v.by_day.map((d) => ({ ...d, title: `${d.count} demande(s)` }))} />
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Par statut</h2>
        <Bars rows={LEAD_STATUSES.map((s) => [STATUS_LABELS[s], v.by_status[s] ?? 0])} />
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Par offre actuelle</h2>
        <Bars rows={['starter', 'business', 'enterprise', 'minimal'].map((p) => [PLAN_NAMES[p], v.by_plan[p] ?? 0])} />
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Par entreprise</h2>
        <OrgCounts rows={v.by_org.map((o) => ({ ...o, extra: `${o.converted} converties` }))} unit="demandes" />
      </section>
    </>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Volume de demandes">Des nombres seulement : le contenu appartient à chaque entreprise.</PageTitle>
      <Suspense fallback={<Loading />}>
        <Volumes searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
