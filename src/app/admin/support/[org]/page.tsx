import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { z } from 'zod'
import { BackLink } from '@/components/public/parts'
import { Alert } from '@/components/ui'
import { requireStaff } from '@/lib/auth/guards'
import { consoleErrorMessage } from '@/lib/console/labels'
import { formatDayTime, formatTime } from '@/lib/content/dates'
import { STATUS_CLASSES, STATUS_LABELS, type LeadStatus } from '@/lib/leads/labels'
import { createClient } from '@/lib/supabase/server'
import { Loading, PageTitle } from '../../parts'

// Mode support : demandes d'un client qui a ouvert l'accès. La fonction de la
// base vérifie l'accès et note la lecture ; aucune lecture directe n'existe.

type Result = {
  org: { id: string; name: string }
  session: { reason: string; expires_at: string }
  leads: { id: string; name: string | null; status: LeadStatus; created_at: string; anonymized: boolean; service: string | null }[]
}
type Params = Promise<{ org: string }>

async function Leads({ params }: { params: Params }) {
  await requireStaff()
  const org = z.uuid().safeParse((await params).org)
  if (!org.success) notFound()
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('support_list_leads', { p_org: org.data })
  if (error || !data) return <Alert>{consoleErrorMessage(error?.message)}</Alert>
  const r = data as Result
  return (
    <>
      <PageTitle title={`Demandes de ${r.org.name}`}>« {r.session.reason} »</PageTitle>
      <Alert tone="info">Accès ouvert jusqu’à {formatTime(r.session.expires_at)}. Lecture seule ; le client voit ce que vous ouvrez.</Alert>
      {r.leads.length === 0 ? <p className="text-[15px] text-ardoise">Cette entreprise n’a reçu aucune demande.</p> : null}
      <ul className="flex flex-col gap-2">
        {r.leads.map((l) => (
          <li key={l.id}>
            <Link href={`/admin/support/${r.org.id}/${l.id}`} prefetch={false} className="flex min-h-11 items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3 text-sm hover:border-vert">
              <span className="flex min-w-0 grow flex-col">
                <span className="truncate font-semibold">{l.anonymized ? 'Demande effacée' : l.name}</span>
                <span className="truncate text-ardoise">
                  {formatDayTime(l.created_at)} · {l.service ?? 'Service non précisé'}
                </span>
              </span>
              <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS_CLASSES[l.status]}`}>{STATUS_LABELS[l.status]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

export default function Page({ params }: { params: Params }) {
  return (
    <div className="flex flex-col gap-5">
      <BackLink href="/admin/support">Mode support</BackLink>
      <Suspense fallback={<Loading />}>
        <Leads params={params} />
      </Suspense>
    </div>
  )
}
