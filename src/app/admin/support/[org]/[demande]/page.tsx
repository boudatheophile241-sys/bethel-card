import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { z } from 'zod'
import { Alert } from '@/components/ui'
import { requireStaff } from '@/lib/auth/guards'
import { consoleErrorMessage } from '@/lib/console/labels'
import { formatDayTime } from '@/lib/content/dates'
import { STATUS_LABELS, type LeadStatus } from '@/lib/leads/labels'
import { formatPhone } from '@/lib/public/links'
import { createClient } from '@/lib/supabase/server'
import { Loading, PageTitle } from '../../../parts'

// Mode support : une demande, en lecture seule. Lecture notée par la base.

type Lead = {
  name: string | null
  whatsapp: string | null
  email: string | null
  locality: string | null
  message: string | null
  status: LeadStatus
  created_at: string
  first_response_at: string | null
  anonymized_at: string | null
  org_name: string
  service: string | null
  assigned: string | null
  support: string | null
  notes: number
  emails: { event: string; status: string; created_at: string; sent_at: string | null }[]
}
type Params = Promise<{ org: string; demande: string }>

const EMAIL_EVENTS: Record<string, string> = { 'lead.received': 'Nouvelle demande', 'lead.reminder_24h': 'Relance 24 h' }
const EMAIL_STATUS: Record<string, string> = { pending: 'en attente', sent: 'envoyé', failed: 'échec', skipped: 'non envoyé' }

async function Detail({ params }: { params: Params }) {
  await requireStaff()
  const ids = z.object({ org: z.uuid(), demande: z.uuid() }).safeParse(await params)
  if (!ids.success) notFound()
  const { org, demande } = ids.data
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('support_read_lead', { p_org: org, p_lead: demande })
  if (error || !data) return <Alert>{consoleErrorMessage(error?.message)}</Alert>
  const l = data as Lead
  const rows: [string, string | null][] = [
    ['Entreprise', l.org_name],
    ['Statut', STATUS_LABELS[l.status]],
    ['Service', l.service ?? 'Non précisé'],
    ['Responsable', l.assigned ?? 'Aucun'],
    ['Origine', l.support ? `Support « ${l.support} »` : 'Page de l’entreprise'],
    ['WhatsApp', l.whatsapp ? formatPhone(l.whatsapp) : null],
    ['E-mail', l.email],
    ['Localité', l.locality],
    ['Première réponse', l.first_response_at ? formatDayTime(l.first_response_at) : 'Pas encore'],
    ['Notes internes', l.notes ? `${l.notes}, réservées à l’entreprise` : 'Aucune'],
  ]
  return (
    <>
      <Link href={`/admin/support/${org}`} prefetch={false} className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-vert-profond underline-offset-4 hover:underline">
        Toutes ses demandes
      </Link>
      <PageTitle title={l.name ?? 'Demande effacée'}>Reçue le {formatDayTime(l.created_at)}</PageTitle>
      {l.anonymized_at ? <Alert tone="info">Coordonnées et message effacés le {formatDayTime(l.anonymized_at)}, à la fin de la durée de conservation.</Alert> : null}
      <section className="flex flex-col gap-3 rounded-2xl border border-bordure bg-white p-4">
        <dl className="grid gap-2 text-[15px] sm:grid-cols-[9rem_1fr]">
          {rows.map(([k, v]) =>
            v ? (
              <div key={k} className="contents">
                <dt className="text-ardoise">{k}</dt>
                <dd className="font-medium break-words">{v}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {l.message ? <p className="rounded-xl bg-neige p-3.5 text-[15px] leading-relaxed break-words whitespace-pre-line">{l.message}</p> : null}
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-titre text-lg font-semibold">E-mails aux gestionnaires</h2>
        {l.emails.length === 0 ? <p className="text-[15px] text-ardoise">Aucun.</p> : null}
        <ul className="text-sm">
          {l.emails.map((e, i) => (
            <li key={i} className="py-1">
              {EMAIL_EVENTS[e.event] ?? e.event} : {EMAIL_STATUS[e.status] ?? e.status} · {formatDayTime(e.sent_at ?? e.created_at)}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

export default function Page({ params }: { params: Params }) {
  return (
    <div className="flex flex-col gap-5">
      <Suspense fallback={<Loading />}>
        <Detail params={params} />
      </Suspense>
    </div>
  )
}
