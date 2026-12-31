import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { WhatsAppButton } from '@/components/public/stroke'
import { Alert } from '@/components/ui'
import { requireCurrentMembership } from '@/lib/auth/guards'
import { formatDayTime, formatTime } from '@/lib/content/dates'
import { whatsappLink } from '@/lib/public/links'
import { bethelWhatsapp } from '@/lib/subscriptions/contact'
import { createClient } from '@/lib/supabase/server'
import { CloseAccessForm, OpenAccessForm } from './forms'

// Assistance (étape 6c) : le client ouvre à Bethel Digital l'accès à ses
// demandes pour 2 heures, le ferme quand il veut, et voit ce qui a été lu.

export const metadata: Metadata = { title: 'Assistance', robots: { index: false } }

type Access = {
  open: { reason: string; expires_at: string } | null
  sessions: {
    id: string
    reason: string
    started_at: string
    ended_at: string | null
    reads: { at: string; kind: string; lead_id: string | null; lead_name: string | null }[]
  }[]
}

async function Content() {
  const membership = await requireCurrentMembership()
  if (membership.role !== 'owner' && membership.role !== 'admin') {
    return <p className="text-[15px] text-ardoise">Seul un propriétaire ou un administrateur de votre entreprise peut ouvrir cette page.</p>
  }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('get_my_support_access', { p_org: membership.organizationId })
  if (error || !data) return <p className="text-[15px] text-ardoise">Ces informations sont momentanément indisponibles.</p>
  const a = data as Access
  const contact = bethelWhatsapp()

  return (
    <>
      {contact ? (
        <WhatsAppButton href={whatsappLink(contact, `Bonjour, j’ai besoin d’aide pour la page de ${membership.organization.name}.`)}>Écrire à Bethel Digital</WhatsAppButton>
      ) : (
        <p className="text-[15px] text-ardoise">Pour toute question, contactez votre interlocuteur Bethel Digital.</p>
      )}

      <section className="flex flex-col gap-4 rounded-2xl border border-bordure bg-white p-5 sm:p-6">
        <div>
          <h2 className="font-titre text-lg font-semibold">Laisser Bethel Digital voir vos demandes</h2>
          <p className="mt-1 text-[15px] text-ardoise">
            Les demandes de vos clients sont privées : notre équipe ne les voit pas. Si vous avez besoin d’aide sur l’une d’elles, vous pouvez ouvrir l’accès pour 2 heures. Nous pourrons les lire, sans
            rien modifier. Vos notes internes restent cachées, et vous verrez ici ce qui a été lu.
          </p>
        </div>
        {a.open ? (
          <>
            <Alert tone="info">
              Accès ouvert jusqu’à {formatTime(a.open.expires_at)} : « {a.open.reason} »
            </Alert>
            <CloseAccessForm />
          </>
        ) : (
          <OpenAccessForm />
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-titre text-lg font-semibold">Accès et lectures</h2>
        {a.sessions.length === 0 ? <p className="text-[15px] text-ardoise">Vous n’avez jamais ouvert l’accès.</p> : null}
        {a.sessions.map((s) => (
          <article key={s.id} className="rounded-2xl border border-bordure bg-white px-4 py-3 text-[15px]">
            <h3 className="font-semibold break-words">« {s.reason} »</h3>
            <p className="text-sm text-ardoise">
              Ouvert le {formatDayTime(s.started_at)}
              {s.ended_at ? `, terminé le ${formatDayTime(s.ended_at)}` : ', en cours'}
            </p>
            {s.reads.length === 0 ? <p className="mt-1 text-sm">Rien n’a été lu.</p> : null}
            <ul className="mt-1 text-sm">
              {s.reads.map((r, i) => (
                <li key={i} className="break-words">
                  {formatTime(r.at)} :{' '}
                  {r.kind === 'support_mode.leads_listed' ? (
                    'liste de vos demandes'
                  ) : r.lead_id ? (
                    <Link href={`/espace/demandes/${r.lead_id}`} className="font-semibold text-vert-profond underline-offset-4 hover:underline">
                      demande : {r.lead_name ?? 'contact effacé'}
                    </Link>
                  ) : (
                    'une demande'
                  )}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </>
  )
}

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titre text-2xl font-semibold">Assistance</h1>
      <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
        <Content />
      </Suspense>
    </div>
  )
}
