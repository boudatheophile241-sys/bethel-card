'use client'

import { useActionState, useState } from 'react'
import { Alert, Field, PrimaryButton, SecondaryButton, SelectField, TextArea } from '@/components/ui'
import { LEVELS, targetLabel } from '@/lib/moderation/labels'
import { dismissSignal, moderate, revertModeration, reviewVerification, withdrawVerification, type ActionState } from './actions'

export type Target = { kind: string; id: string; label: string }

export function ModerateForm({ org, orgName, targets, canDelete, report, flag }: { org: string; orgName: string; targets: Target[]; canDelete: boolean; report?: string; flag?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(moderate, {})
  const [level, setLevel] = useState('')
  const [target, setTarget] = useState('')
  const [reason, setReason] = useState('')
  if (state.done) return <Alert tone="success">{state.done}</Alert>
  const heavy = level === 'suspend' || level === 'delete'
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="report" value={report ?? ''} />
      <input type="hidden" name="flag" value={flag ?? ''} />
      {state.message ? <Alert>{state.message}</Alert> : null}
      {/* Champs contrôlés : la saisie reste après une erreur. */}
      <SelectField label="Mesure" name="level" value={level} onChange={(e) => setLevel(e.target.value)} error={state.errors?.level}>
        <option value="">Choisir…</option>
        {LEVELS.filter(([v]) => v !== 'delete' || canDelete).map(([v, label]) => (
          <option key={v} value={v}>
            {label}
          </option>
        ))}
      </SelectField>
      {level === 'hide_content' ? (
        <SelectField label="Contenu à masquer" name="target" value={target} onChange={(e) => setTarget(e.target.value)} error={state.errors?.target}>
          <option value="">Choisir…</option>
          {targets.map((t) => (
            <option key={`${t.kind}:${t.id}`} value={`${t.kind}:${t.id}`}>
              {targetLabel(t.label)}
            </option>
          ))}
        </SelectField>
      ) : null}
      <TextArea label="Motif, lu par le client" name="reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} error={state.errors?.reason} />
      {heavy ? (
        <Alert tone="info">
          {level === 'suspend' ? `La page de ${orgName} affichera « momentanément indisponible ».` : `La page de ${orgName} deviendra introuvable et ses QR codes inactifs.`} Rien n’est effacé, et vous pourrez annuler.
        </Alert>
      ) : null}
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Enregistrement…' : 'Appliquer la mesure'}
      </PrimaryButton>
    </form>
  )
}

function ReasonDetails({ summary, submit, action, hidden, label }: { summary: string; submit: string; label: string; hidden: Record<string, string>; action: (s: ActionState, f: FormData) => Promise<ActionState> }) {
  const [state, run, pending] = useActionState<ActionState, FormData>(action, {})
  if (state.done) return <Alert tone="success">{state.done}</Alert>
  return (
    <details className="text-sm">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-erreur">{summary}</summary>
      <form action={run} className="mt-2 flex flex-col gap-3" noValidate>
        {Object.entries(hidden).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {state.message ? <Alert>{state.message}</Alert> : null}
        <Field label={label} name="reason" maxLength={500} error={state.errors?.reason} />
        <SecondaryButton type="submit" disabled={pending}>
          {pending ? 'Enregistrement…' : submit}
        </SecondaryButton>
      </form>
    </details>
  )
}

export function RevertForm({ action }: { action: string }) {
  return <ReasonDetails summary="Annuler cette mesure" submit="Confirmer l’annulation" label="Motif de l’annulation, lu par le client" hidden={{ action }} action={revertModeration} />
}

export function WithdrawForm({ org }: { org: string }) {
  return <ReasonDetails summary="Retirer le badge" submit="Confirmer le retrait" label="Motif du retrait, lu par le client" hidden={{ org }} action={withdrawVerification} />
}

export function DismissForm({ kind, id }: { kind: 'report' | 'flag'; id: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(dismissSignal, {})
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      {state.message ? <Alert>{state.message}</Alert> : null}
      <SecondaryButton type="submit" disabled={pending}>
        {pending ? 'Classement…' : 'Classer sans suite'}
      </SecondaryButton>
    </form>
  )
}

export function ReviewForm({ request }: { request: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(reviewVerification, {})
  if (state.done) return <Alert tone="success">{state.done}</Alert>
  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="request" value={request} />
      {state.message ? <Alert>{state.message}</Alert> : null}
      {/* Zone de texte, pas un champ simple : la touche Entrée y enverrait le
          formulaire avec le premier bouton, « Accorder ». */}
      <TextArea label="Motif, en cas de refus (lu par le client)" name="reason" rows={2} maxLength={500} error={state.errors?.reason} />
      <div className="grid gap-2 sm:grid-cols-2">
        <PrimaryButton type="submit" name="decision" value="approve" disabled={pending}>
          Accorder le badge
        </PrimaryButton>
        <SecondaryButton type="submit" name="decision" value="reject" disabled={pending}>
          Refuser
        </SecondaryButton>
      </div>
    </form>
  )
}
