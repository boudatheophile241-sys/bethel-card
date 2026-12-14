import Link from 'next/link'
import { Suspense } from 'react'
import { requireOrgRole } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { formatSupportCode } from '@/lib/supports/code'
import { supportTypeLabel } from '@/lib/supports/labels'

// Statistiques (étape 5c). Les chiffres viennent de get_org_stats, qui
// applique le niveau de l'offre et l'historique permis. Les quatre familles
// restent séparées : consultations, interactions, demandes, conversions.

type Stats = {
  level: 'totals' | 'views' | 'detailed' | 'team'
  days: number
  max_days: number
  totals: { views: number; interactions: number; leads: number; conversions: number }
  by_day: { day: string; views: number; leads: number }[]
  by_channel?: Partial<Record<'qr' | 'nfc' | 'link' | 'direct', number>>
  by_button?: Partial<Record<string, number>>
  by_support?: { id: string; code: string; label: string | null; type: string; views: number; leads: number }[]
  by_profile?: { id: string; name: string; views: number }[]
}

const PERIODS = [7, 30, 90, 365] as const
const CHANNELS: [keyof NonNullable<Stats['by_channel']>, string][] = [
  ['qr', 'QR code'],
  ['nfc', 'Carte NFC'],
  ['link', 'Lien partagé'],
  ['direct', 'Accès direct'],
]
const BUTTONS: [string, string][] = [
  ['click_whatsapp', 'WhatsApp'],
  ['click_call', 'Appel'],
  ['quote_form_open', 'Demande de devis ouverte'],
  ['vcard_download', 'Contact enregistré'],
  ['click_email', 'E-mail'],
  ['click_website', 'Site web et liens'],
  ['share', 'Partage'],
]

const nf = new Intl.NumberFormat('fr-FR')
type Search = Promise<{ jours?: string | string[] }>

function Figure({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="flex flex-col-reverse gap-0.5 rounded-2xl border border-bordure bg-white p-4">
      <dt className="text-[13px] leading-snug text-ardoise">
        <span className="font-semibold text-encre">{label}</span>
        <span className="block">{hint}</span>
      </dt>
      <dd className="font-titre text-3xl font-semibold text-vert-profond">{nf.format(value)}</dd>
    </div>
  )
}

function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n))
  return (
    <ul className="flex flex-col gap-2">
      {rows.map(([label, n]) => (
        <li key={label} className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-2 text-sm">
          <span className="truncate">{label}</span>
          <span className="h-2.5 rounded-full bg-brume" aria-hidden="true">
            <span className="block h-2.5 rounded-full bg-vert" style={{ width: `${(n / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{nf.format(n)}</span>
        </li>
      ))}
    </ul>
  )
}

async function Statistics({ searchParams }: { searchParams: Search }) {
  const membership = await requireOrgRole(['owner', 'admin'])
  const raw = Number((await searchParams).jours)
  const asked = PERIODS.includes(raw as (typeof PERIODS)[number]) ? raw : 30
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_org_stats', { p_org: membership.organizationId, p_days: asked })
  if (error || !data) return <p className="text-[15px] text-ardoise">Les statistiques sont momentanément indisponibles.</p>
  const s = data as Stats
  const detailed = s.level === 'detailed' || s.level === 'team'
  const maxDay = Math.max(1, ...s.by_day.map((d) => d.views))

  const chip = (on: boolean) =>
    `flex h-11 shrink-0 items-center rounded-full border-[1.5px] px-3.5 text-[13px] whitespace-nowrap ${
      on ? 'border-encre bg-encre font-semibold text-white' : 'border-bordure bg-white font-medium text-encre'
    }`

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Statistiques</h1>
        <p className="mt-1 text-[15px] text-ardoise">
          {s.days} derniers jours. Robots et aperçus de liens exclus ; aucun visiteur n’est suivi individuellement.
        </p>
      </div>

      <nav aria-label="Période" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {PERIODS.map((p) =>
          p <= s.max_days ? (
            <Link key={p} href={`/espace/statistiques?jours=${p}`} className={chip(s.days === p)} aria-current={s.days === p ? 'page' : undefined}>
              {p === 365 ? '12 mois' : `${p} jours`}
            </Link>
          ) : null,
        )}
      </nav>

      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Figure label="Consultations" value={s.totals.views} hint="ouvertures de vos pages" />
        <Figure label="Interactions" value={s.totals.interactions} hint="WhatsApp, appel, contact…" />
        <Figure label="Demandes" value={s.totals.leads} hint="formulaires de devis envoyés" />
        <Figure label="Conversions" value={s.totals.conversions} hint="demandes passées en « Converti »" />
      </dl>

      <section aria-labelledby="jours-titre" className="flex flex-col gap-2">
        <h2 id="jours-titre" className="font-titre text-lg font-semibold">
          Consultations par jour
        </h2>
        <div className="flex h-28 items-end gap-px rounded-2xl border border-bordure bg-white p-3" role="img"
          aria-label={`Consultations par jour sur ${s.days} jours, maximum ${nf.format(maxDay)} en une journée`}>
          {s.by_day.map((d) => (
            <span
              key={d.day}
              title={`${new Date(`${d.day}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} : ${d.views} consultation(s), ${d.leads} demande(s)`}
              className="min-w-0 flex-1 rounded-t-sm bg-vert"
              style={{ height: `${Math.max(d.views > 0 ? 4 : 0, (d.views / maxDay) * 100)}%` }}
            />
          ))}
        </div>
      </section>

      {detailed ? (
        <>
          <section className="flex flex-col gap-2">
            <h2 className="font-titre text-lg font-semibold">D’où viennent vos visiteurs</h2>
            <Bars rows={CHANNELS.map(([k, label]) => [label, s.by_channel?.[k] ?? 0])} />
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="font-titre text-lg font-semibold">Boutons utilisés</h2>
            <Bars rows={BUTTONS.map(([k, label]) => [label, s.by_button?.[k] ?? 0])} />
          </section>
          <section className="flex flex-col gap-2">
            <h2 className="font-titre text-lg font-semibold">Par support</h2>
            {(s.by_support ?? []).length === 0 ? (
              <p className="text-[13px] text-ardoise">Aucun support actif. Chaque QR code ou carte a ses propres chiffres.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {(s.by_support ?? []).map((sp) => (
                  <li key={sp.id} className="flex items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3 text-sm">
                    <span className="flex min-w-0 grow flex-col">
                      <span className="truncate font-semibold">{sp.label ?? supportTypeLabel(sp.type)}</span>
                      <span className="text-[13px] text-ardoise">{formatSupportCode(sp.code)}</span>
                    </span>
                    <span className="text-right tabular-nums">
                      <span className="block font-semibold">{nf.format(sp.views)} consultations</span>
                      <span className="block text-ardoise">{nf.format(sp.leads)} demandes</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {s.level === 'team' && (
            <section className="flex flex-col gap-2">
              <h2 className="font-titre text-lg font-semibold">Pages des collaborateurs</h2>
              {(s.by_profile ?? []).length === 0 ? (
                <p className="text-[13px] text-ardoise">Aucune consultation de page de collaborateur sur la période.</p>
              ) : (
                <Bars rows={(s.by_profile ?? []).map((p) => [p.name, p.views])} />
              )}
            </section>
          )}
        </>
      ) : (
        <p className="rounded-2xl border border-dashed border-bordure bg-white p-4 text-[13px] text-ardoise">
          {s.level === 'totals'
            ? 'Votre offre a expiré : les mesures continuent, le détail redeviendra consultable au renouvellement.'
            : 'Le détail par support, par canal (QR ou NFC) et par bouton est inclus à partir de l’offre Business.'}
        </p>
      )}
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Statistics searchParams={searchParams} />
    </Suspense>
  )
}
