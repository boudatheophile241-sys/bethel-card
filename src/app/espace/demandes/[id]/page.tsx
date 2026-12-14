import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { BackLink } from '@/components/public/parts'
import { requireOrgRole } from '@/lib/auth/guards'
import { getEntitlements } from '@/lib/content/server'
import { STATUS_CLASSES, STATUS_LABELS, inboxLevel, type LeadStatus } from '@/lib/leads/labels'
import { formatPhone, mailtoLink, telLink, whatsappLink } from '@/lib/public/links'
import { createClient } from '@/lib/supabase/server'
import { AssignForm, MarkRead, NoteForm, ReplyButton, StatusForm } from './panel'

type Params = Promise<{ id: string }>

type Lead = {
  id: string
  name: string | null
  whatsapp: string | null
  email: string | null
  locality: string | null
  message: string | null
  status: LeadStatus
  source_kind: string
  created_at: string
  first_response_at: string | null
  reminder_sent_at: string | null
  anonymized_at: string | null
  assigned_profile_id: string | null
  services: { title: string } | null
  supports: { label: string | null; code: string; type: string } | null
}

const EVENT_LABELS: Record<string, string> = {
  received: 'Demande reçue',
  notified: 'Gestionnaires prévenus',
  status_changed: 'Statut modifié',
  assigned: 'Responsable modifié',
  reminder_sent: 'Relance envoyée (24 h sans réponse)',
  note_added: 'Note ajoutée',
  responded: 'Réponse sur WhatsApp',
  exported: 'Exportée',
}

const dateFr = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { timeZone: 'Africa/Ouagadougou', dateStyle: 'medium', timeStyle: 'short' })

async function LeadDetail({ params }: { params: Params }) {
  const { id } = await params
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound()
  const membership = await requireOrgRole(['owner', 'admin'])
  const supabase = await createClient()
  const [{ data }, { data: notes }, { data: events }, { data: profiles }, entitlements] = await Promise.all([
    supabase
      .from('leads')
      .select(
        'id, name, whatsapp, email, locality, message, status, source_kind, created_at, first_response_at, reminder_sent_at, anonymized_at, assigned_profile_id, services(title), supports(label, code, type)',
      )
      .eq('id', id)
      .eq('organization_id', membership.organizationId)
      .maybeSingle(),
    supabase.from('lead_notes').select('id, body, created_at').eq('lead_id', id).order('created_at'),
    supabase.from('lead_events').select('id, event, data, created_at').eq('lead_id', id).order('created_at').order('id'),
    supabase
      .from('member_profiles')
      .select('id, first_name, last_name')
      .eq('organization_id', membership.organizationId)
      .eq('status', 'active')
      .is('deleted_at', null)
      .order('first_name'),
    getEntitlements(supabase, membership.organizationId),
  ])
  const lead = data as unknown as Lead | null
  // « Reçue » toujours en tête : l'événement « prévenus » est écrit dans la même seconde.
  const history = ((events ?? []) as { id: number; event: string; data: Record<string, unknown>; created_at: string }[]).toSorted(
    (a, b) => Number(b.event === 'received') - Number(a.event === 'received'),
  )
  if (!lead) notFound()

  const level = inboxLevel(entitlements.value('lead_inbox'))
  const canReassign = level === 'full' && entitlements.value('lead_reassign') === true
  const people = ((profiles ?? []) as { id: string; first_name: string; last_name: string }[]).map((p) => ({
    id: p.id,
    name: `${p.first_name} ${p.last_name}`.trim(),
  }))
  const assigned = people.find((p) => p.id === lead.assigned_profile_id)?.name ?? null
  const reply = lead.whatsapp
    ? whatsappLink(lead.whatsapp, `Bonjour ${lead.name ?? ''}, ${membership.organization.name} vous répond au sujet de votre demande de devis.`)
    : null
  const source = lead.supports ? `Support « ${lead.supports.label ?? lead.supports.code} »` : 'Page de l’entreprise'

  return (
    <div className="flex flex-col gap-5">
      <MarkRead leadId={lead.id} />
      <BackLink href="/espace/demandes">Demandes</BackLink>

      {lead.anonymized_at ? (
        <p className="rounded-2xl border border-dashed border-bordure bg-white p-5 text-[15px] text-ardoise">
          Cette demande a été effacée le {dateFr(lead.anonymized_at)}, à la fin de la durée de conservation choisie pour votre entreprise.
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="break-words font-titre text-2xl font-semibold">{lead.name}</h1>
              {level === 'full' && (
                <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${STATUS_CLASSES[lead.status]}`}>{STATUS_LABELS[lead.status]}</span>
              )}
            </div>
            <p className="text-[13px] text-ardoise">
              Reçue le {dateFr(lead.created_at)} · {source}
            </p>
          </div>

          <section className="flex flex-col gap-3 rounded-2xl border border-bordure bg-white p-4">
            <dl className="grid gap-2 text-[15px] sm:grid-cols-[9rem_1fr]">
              <dt className="text-ardoise">Service</dt>
              <dd className="font-medium">{lead.services?.title ?? 'Non précisé'}</dd>
              {lead.whatsapp && (
                <>
                  <dt className="text-ardoise">WhatsApp</dt>
                  <dd className="font-medium">
                    <a href={telLink(lead.whatsapp)} className="underline-offset-2 hover:underline">
                      {formatPhone(lead.whatsapp)}
                    </a>
                  </dd>
                </>
              )}
              {lead.email && (
                <>
                  <dt className="text-ardoise">E-mail</dt>
                  <dd className="break-all font-medium">
                    <a href={mailtoLink(lead.email)} className="underline-offset-2 hover:underline">
                      {lead.email}
                    </a>
                  </dd>
                </>
              )}
              {lead.locality && (
                <>
                  <dt className="text-ardoise">Localité</dt>
                  <dd className="font-medium">{lead.locality}</dd>
                </>
              )}
              {assigned && (
                <>
                  <dt className="text-ardoise">Responsable</dt>
                  <dd className="font-medium">{assigned}</dd>
                </>
              )}
            </dl>
            <p className="whitespace-pre-line break-words rounded-xl bg-neige p-3.5 text-[15px] leading-relaxed">{lead.message}</p>
            {reply && level !== 'readonly' && <ReplyButton leadId={lead.id} href={reply} responded={lead.first_response_at !== null} />}
            {lead.first_response_at && (
              <p className="text-[13px] text-ardoise">Première réponse enregistrée le {dateFr(lead.first_response_at)}.</p>
            )}
          </section>

          {level === 'full' && (
            <section className="flex flex-col gap-4 rounded-2xl border border-bordure bg-white p-4">
              <h2 className="font-titre text-lg font-semibold">Suivi</h2>
              <StatusForm leadId={lead.id} status={lead.status} />
              {canReassign && <AssignForm leadId={lead.id} profiles={people} assigned={lead.assigned_profile_id} />}
              <div className="flex flex-col gap-2">
                <h3 className="text-sm font-semibold">Notes internes</h3>
                {(notes ?? []).length === 0 ? (
                  <p className="text-[13px] text-ardoise">Aucune note. Elles ne sont visibles que par les gestionnaires de votre entreprise.</p>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {((notes ?? []) as { id: string; body: string; created_at: string }[]).map((n) => (
                      <li key={n.id} className="rounded-xl bg-neige p-3">
                        <p className="whitespace-pre-line break-words text-[15px]">{n.body}</p>
                        <p className="mt-1 text-[12px] text-ardoise">{dateFr(n.created_at)}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <NoteForm leadId={lead.id} />
              </div>
            </section>
          )}
          {level === 'simple' && (
            <p className="text-[13px] text-ardoise">
              Les statuts, les notes, l’envoi au responsable du service et la relance après 24 h sont inclus à partir de l’offre Business.
            </p>
          )}
        </>
      )}

      {level === 'full' && history.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="font-titre text-lg font-semibold">Historique</h2>
          <ol className="flex flex-col gap-1.5 text-[13px]">
            {history.map((e) => (
              <li key={e.id} className="flex gap-2">
                <span className="shrink-0 text-ardoise">{dateFr(e.created_at)}</span>
                <span>
                  {EVENT_LABELS[e.event] ?? e.event}
                  {e.event === 'status_changed' && typeof e.data.to === 'string' && ` : ${STATUS_LABELS[e.data.to as LeadStatus] ?? e.data.to}`}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  )
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <LeadDetail params={params} />
    </Suspense>
  )
}
