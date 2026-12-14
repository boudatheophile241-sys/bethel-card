'use client'

import { useActionState, useEffect, useRef } from 'react'
import { WhatsAppButton } from '@/components/public/stroke'
import { LEAD_STATUSES, STATUS_LABELS, type LeadStatus } from '@/lib/leads/labels'
import { addLeadNote, assignLead, markLeadNotificationsRead, markLeadResponded, setLeadStatus, type LeadActionState } from '../actions'

const initial: LeadActionState = {}

function Feedback({ state }: { state: LeadActionState }) {
  if (!state.message) return null
  return (
    <p role="alert" className="text-[13px] font-medium text-erreur">
      {state.message}
    </p>
  )
}

const select = 'h-11 w-full rounded-xl border border-bordure bg-white px-3 text-[15px] text-encre'
const secondary =
  'flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-bordure bg-white px-4 text-sm font-semibold text-encre hover:border-vert disabled:opacity-60'

/** Notifications de cette demande marquées comme lues à l'ouverture. */
export function MarkRead({ leadId }: { leadId: string }) {
  const done = useRef(false)
  useEffect(() => {
    if (done.current) return
    done.current = true
    markLeadNotificationsRead(leadId).catch(() => undefined)
  }, [leadId])
  return null
}

export function ReplyButton({ leadId, href, responded }: { leadId: string; href: string; responded: boolean }) {
  return (
    <div onClickCapture={() => (responded ? undefined : void markLeadResponded(leadId).catch(() => undefined))}>
      <WhatsAppButton href={href}>Répondre sur WhatsApp</WhatsAppButton>
    </div>
  )
}

export function StatusForm({ leadId, status }: { leadId: string; status: LeadStatus }) {
  const [state, action, pending] = useActionState(setLeadStatus.bind(null, leadId), initial)
  return (
    <form action={action} className="flex flex-col gap-1.5">
      <label htmlFor="status" className="text-sm font-semibold">
        Statut
      </label>
      <div className="flex gap-2">
        <select id="status" name="status" defaultValue={status} className={select}>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
        <button type="submit" disabled={pending} className={secondary}>
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
      <Feedback state={state} />
    </form>
  )
}

export function AssignForm({ leadId, profiles, assigned }: { leadId: string; profiles: { id: string; name: string }[]; assigned: string | null }) {
  const [state, action, pending] = useActionState(assignLead.bind(null, leadId), initial)
  return (
    <form action={action} className="flex flex-col gap-1.5">
      <label htmlFor="profile" className="text-sm font-semibold">
        Responsable
      </label>
      <div className="flex gap-2">
        <select id="profile" name="profile" defaultValue={assigned ?? ''} className={select}>
          <option value="">Aucun</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <button type="submit" disabled={pending} className={secondary}>
          {pending ? 'Enregistrement…' : 'Attribuer'}
        </button>
      </div>
      <Feedback state={state} />
    </form>
  )
}

export function NoteForm({ leadId }: { leadId: string }) {
  const [state, action, pending] = useActionState(addLeadNote.bind(null, leadId), initial)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state.ok) form.current?.reset()
  }, [state])
  return (
    <form ref={form} action={action} className="flex flex-col gap-2">
      <label htmlFor="note" className="sr-only">
        Nouvelle note
      </label>
      <textarea
        id="note"
        name="body"
        rows={3}
        maxLength={2000}
        placeholder="Ajouter une note (rendez-vous, montant proposé…)"
        className="rounded-xl border border-bordure bg-white px-3.5 py-2.5 text-[15px] text-encre outline-none focus:border-vert"
      />
      <Feedback state={state} />
      <button type="submit" disabled={pending} className={`${secondary} self-start`}>
        {pending ? 'Ajout…' : 'Ajouter la note'}
      </button>
    </form>
  )
}
