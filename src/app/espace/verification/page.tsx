import type { Metadata } from 'next'
import { Suspense } from 'react'
import { VerifiedBadge } from '@/components/public/parts'
import { WhatsAppButton } from '@/components/public/stroke'
import { Alert } from '@/components/ui'
import { requireCurrentMembership } from '@/lib/auth/guards'
import { LEVEL_LABELS, targetLabel } from '@/lib/moderation/labels'
import { whatsappLink } from '@/lib/public/links'
import { bethelWhatsapp } from '@/lib/subscriptions/contact'
import { createClient } from '@/lib/supabase/server'
import { VerificationForm } from './form'

// Vérification (étape 6b) : badge et décisions de modération qui concernent
// l'entreprise, avec leur motif, sans nom d'agent ni mention d'un signalement.

export const metadata: Metadata = { title: 'Vérification', robots: { index: false } }

type Trust = {
  status: string
  verification_status: string
  last_request: { status: string; reason: string | null; created_at: string } | null
  actions: { level: string; target_label: string | null; reason: string; created_at: string; reverted_at: string | null }[]
}
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'Africa/Ouagadougou' })
const fmt = (iso: string) => dateFormat.format(new Date(iso))

async function Content() {
  const membership = await requireCurrentMembership()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_my_trust', { p_org: membership.organizationId })
  if (error || !data) return <p className="text-[15px] text-ardoise">Ces informations sont momentanément indisponibles.</p>
  const t = data as Trust
  const manager = membership.role === 'owner' || membership.role === 'admin'
  const contact = bethelWhatsapp()

  return (
    <>
      {t.status === 'suspended' ? <Alert>Votre page est suspendue. Vos contenus sont conservés ; le motif est indiqué plus bas.</Alert> : null}
      {t.status === 'deleted' ? <Alert>Votre page a été retirée. Vos contenus sont conservés ; le motif est indiqué plus bas.</Alert> : null}

      <section className="flex flex-col gap-4 rounded-2xl border border-bordure bg-white p-5 sm:p-6">
        <div>
          <h2 className="font-titre text-lg font-semibold">Badge « Entreprise vérifiée »</h2>
          <p className="mt-1 text-[15px] text-ardoise">Il montre à vos clients que Bethel Digital a contrôlé l’existence de votre entreprise.</p>
        </div>
        {t.verification_status === 'verified' ? (
          <div>
            <VerifiedBadge />
            <p className="mt-2 text-[15px]">Le badge est affiché sur votre page.</p>
          </div>
        ) : t.verification_status === 'pending' ? (
          <Alert tone="info">Demande envoyée{t.last_request ? ` le ${fmt(t.last_request.created_at)}` : ''}, en cours d’examen.</Alert>
        ) : t.status !== 'active' ? (
          <p className="text-[15px] text-ardoise">La demande de badge sera possible quand votre page sera de nouveau en ligne.</p>
        ) : (
          <>
            {t.verification_status === 'rejected' && t.last_request?.reason ? <Alert>Demande refusée : « {t.last_request.reason} »</Alert> : null}
            {manager ? <VerificationForm /> : <p className="text-[15px] text-ardoise">Seul un propriétaire ou un administrateur peut faire la demande.</p>}
          </>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-titre text-lg font-semibold">Décisions concernant votre page</h2>
        {t.actions.length === 0 ? <p className="text-[15px] text-ardoise">Aucune : tout va bien.</p> : null}
        {t.actions.map((a) => (
          <article key={a.created_at + a.level} className="rounded-2xl border border-bordure bg-white px-4 py-3 text-[15px]">
            <h3 className="font-semibold">
              {LEVEL_LABELS[a.level]}
              {a.target_label ? ` · ${targetLabel(a.target_label)}` : ''}
            </h3>
            <p className="break-words text-ardoise">
              Le {fmt(a.created_at)} : « {a.reason} »
            </p>
            {a.reverted_at ? <p className="font-semibold text-vert-profond">Annulée le {fmt(a.reverted_at)}</p> : null}
          </article>
        ))}
        {t.actions.some((a) => !a.reverted_at) ? (
          contact ? (
            <WhatsAppButton href={whatsappLink(contact, `Bonjour, je vous écris au sujet de la page de ${membership.organization.name}.`)}>Écrire à Bethel Digital</WhatsAppButton>
          ) : (
            <p className="text-[15px] text-ardoise">Une erreur ? Contactez votre interlocuteur Bethel Digital.</p>
          )
        ) : null}
      </section>
    </>
  )
}

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titre text-2xl font-semibold">Vérification</h1>
      <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
        <Content />
      </Suspense>
    </div>
  )
}
