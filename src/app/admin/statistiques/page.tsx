import { Suspense } from 'react'
import { Bars, DayChart, Figure } from '@/components/stats'
import { requireStaff } from '@/lib/auth/guards'
import { period } from '@/lib/console/labels'
import { createClient } from '@/lib/supabase/server'
import { Loading, OrgCounts, PageTitle, PeriodChips, Unavailable } from '../parts'

// Console : statistiques de la plateforme (étape 6c), agrégats seulement.

type Stats = {
  totals: { views: number; interactions: number; leads: number; conversions: number }
  by_channel: Partial<Record<string, number>>
  by_day: { day: string; count: number }[]
  by_org: { id: string; name: string; count: number }[]
}
type Search = Promise<{ jours?: string | string[] }>

async function Statistics({ searchParams }: { searchParams: Search }) {
  await requireStaff()
  const days = period((await searchParams).jours)
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_platform_stats', { p_days: days })
  if (error || !data) return <Unavailable />
  const s = data as Stats
  return (
    <>
      <PeriodChips path="/admin/statistiques" days={days} />
      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Figure label="Consultations" value={s.totals.views} hint="toutes les pages" />
        <Figure label="Interactions" value={s.totals.interactions} hint="WhatsApp, appel, contact…" />
        <Figure label="Demandes" value={s.totals.leads} hint="devis envoyés" />
        <Figure label="Conversions" value={s.totals.conversions} hint="passées en « Converti »" />
      </dl>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Consultations par jour</h2>
        <DayChart label={`Consultations par jour sur ${days} jours`} days={s.by_day.map((d) => ({ ...d, title: `${d.count} consultation(s)` }))} />
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Origine des visites</h2>
        <Bars rows={[['qr', 'QR code'], ['nfc', 'Carte NFC'], ['link', 'Lien partagé'], ['direct', 'Accès direct']].map(([k, label]) => [label, s.by_channel[k] ?? 0])} />
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">Pages les plus consultées</h2>
        <OrgCounts rows={s.by_org} unit="consultations" />
      </section>
    </>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Statistiques">Toute la plateforme. Robots exclus, aucun visiteur suivi individuellement.</PageTitle>
      <Suspense fallback={<Loading />}>
        <Statistics searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
