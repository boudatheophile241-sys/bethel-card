import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Alert } from '@/components/ui'
import { WhatsAppButton } from '@/components/public/stroke'
import { requireCurrentMembership } from '@/lib/auth/guards'
import { formatXof } from '@/lib/content/format'
import { whatsappLink } from '@/lib/public/links'
import { createClient } from '@/lib/supabase/server'
import { bethelWhatsapp } from '@/lib/subscriptions/contact'
import { PAID_PLANS, PERIOD_LABELS } from '@/lib/subscriptions/labels'

// Abonnement (étape 6a, ADR 0019). Lecture seule : l'application ne reçoit
// aucun paiement. Le client règle Bethel Digital directement, puis l'équipe
// active son offre depuis la console.

export const metadata: Metadata = { title: 'Abonnement', robots: { index: false } }

type Mine = {
  plan: string
  plan_name: string
  billing_period: 'trial' | 'monthly' | 'annual' | null
  ends_at: string | null
  access_until: string | null
  in_grace: boolean
  history: { plan_name: string; billing_period: string; period_count: number; starts_at: string; ends_at: string }[]
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Ouagadougou' })
const fmt = (iso: string) => dateFormat.format(new Date(iso))
const WEEK = 7 * 24 * 3600 * 1000

async function Subscription() {
  const membership = await requireCurrentMembership()
  const supabase = await createClient()
  const [{ data, error }, { data: plans }] = await Promise.all([
    supabase.rpc('get_my_subscription', { p_org: membership.organizationId }),
    supabase.from('plans').select('code, name, monthly_price, annual_price').in('code', [...PAID_PLANS]).order('position'),
  ])
  if (error || !data) return <p className="text-[15px] text-ardoise">Votre abonnement est momentanément indisponible.</p>
  const s = data as Mine
  const org = membership.organization
  const contact = bethelWhatsapp()
  const minimal = s.plan === 'minimal'
  // eslint-disable-next-line react-hooks/purity -- page rendue à chaque requête, jamais mise en cache
  const soon = !minimal && s.access_until !== null && new Date(s.access_until).getTime() - Date.now() < WEEK

  let line: string
  if (minimal) line = 'Votre page est en version minimale : nom, téléphone, WhatsApp et enregistrement du contact.'
  else if (s.billing_period === 'trial' && s.ends_at) line = `Essai gratuit jusqu’au ${fmt(s.ends_at)}.`
  else if (s.in_grace && s.ends_at && s.access_until)
    line = `Échéance passée le ${fmt(s.ends_at)}. Votre page reste complète jusqu’au ${fmt(s.access_until)} (délai de grâce).`
  else line = `${s.billing_period ? PERIOD_LABELS[s.billing_period] : 'Offre'}, active jusqu’au ${s.ends_at ? fmt(s.ends_at) : '—'}.`

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Abonnement</h1>
        <p className="mt-1 text-[15px] text-ardoise">{org.name}</p>
      </div>

      {soon && s.access_until ? (
        <Alert tone="info">Votre accès complet se termine le {fmt(s.access_until)}. Contactez Bethel Digital pour renouveler.</Alert>
      ) : null}

      <section className="flex flex-col gap-2 rounded-2xl border border-bordure bg-white p-5">
        <p className="text-[13px] text-ardoise">Offre en cours</p>
        <p className="font-titre text-2xl font-semibold text-vert-profond">{s.plan_name}</p>
        <p className="text-[15px]">{line}</p>
        {minimal ? (
          <p className="text-[15px] text-ardoise">Votre contenu est conservé : il réapparaît dès qu’une offre est activée.</p>
        ) : null}
      </section>

      <section aria-labelledby="renouveler" className="flex flex-col gap-3 rounded-2xl border border-bordure bg-white p-5">
        <h2 id="renouveler" className="font-titre text-lg font-semibold">
          Renouveler ou changer d’offre
        </h2>
        <p className="text-[15px] text-ardoise">
          Le paiement se fait directement auprès de Bethel Digital (Orange Money, Moov Money, virement ou espèces), pas
          dans l’application. Votre offre est activée dès réception, et la nouvelle échéance s’affiche ici.
        </p>
        {contact ? (
          <WhatsAppButton
            href={whatsappLink(contact, `Bonjour Bethel Digital, je souhaite renouveler ou changer l’offre de ${org.name} (bethelcard.com/${org.slug}).`)}
          >
            Écrire à Bethel Digital
          </WhatsAppButton>
        ) : (
          <p className="text-[15px] font-semibold">Contactez votre interlocuteur Bethel Digital.</p>
        )}
      </section>

      <section aria-labelledby="tarifs" className="flex flex-col gap-2">
        <h2 id="tarifs" className="font-titre text-lg font-semibold">
          Tarifs
        </h2>
        <ul className="grid gap-2 sm:grid-cols-3">
          {(plans ?? []).map((p) => (
            <li key={p.code as string} className="rounded-2xl border border-bordure bg-white p-4">
              <p className="font-semibold">{p.name as string}</p>
              <p className="text-[15px]">{formatXof(p.monthly_price as number)} / mois</p>
              <p className="text-[13px] text-ardoise">ou {formatXof(p.annual_price as number)} / an (−20 %)</p>
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-ardoise">
          Passage à une offre supérieure : immédiat, les jours restants de l’offre actuelle sont déduits. Passage à une offre
          inférieure : à l’échéance.
        </p>
      </section>

      {s.history.length > 0 ? (
        <section aria-labelledby="historique" className="flex flex-col gap-2">
          <h2 id="historique" className="font-titre text-lg font-semibold">
            Historique
          </h2>
          <ul className="flex flex-col text-sm">
            {s.history.map((h, i) => (
              <li key={i} className="flex flex-wrap gap-x-2 border-t border-bordure py-2">
                <span className="font-semibold">
                  {h.plan_name} · {PERIOD_LABELS[h.billing_period]}
                </span>
                <span className="text-ardoise">
                  du {fmt(h.starts_at)} au {fmt(h.ends_at)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Subscription />
    </Suspense>
  )
}
