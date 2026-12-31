'use client'

import { useActionState, useState } from 'react'
import { Alert, Field, PrimaryButton, SecondaryButton, SelectField } from '@/components/ui'
import { RETENTION_MONTHS } from '@/lib/account/settings'
import { cancelDeletion, requestDeletion, saveRetention, type SettingsState } from './actions'

export function RetentionForm({ months }: { months: number }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveRetention, {})
  const [value, setValue] = useState(String(months))
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <SelectField label="Garder les demandes pendant" name="months" value={value} onChange={(e) => setValue(e.target.value)} error={state.errors?.months}>
        {RETENTION_MONTHS.map((m) => (
          <option key={m} value={m}>
            {m} mois
          </option>
        ))}
      </SelectField>
      {Number(value) < months ? (
        <Alert tone="info">Les demandes de plus de {value} mois seront effacées dans l’heure, sans retour possible. Téléchargez-les avant si vous en avez besoin.</Alert>
      ) : null}
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Enregistrement…' : 'Enregistrer la durée'}
      </PrimaryButton>
    </form>
  )
}

export function DeletionForm({ orgName }: { orgName: string }) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(requestDeletion, {})
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      <Field label={`Pour confirmer, recopiez « ${orgName} »`} name="confirm" autoComplete="off" required error={state.errors?.confirm} />
      <button type="submit" disabled={pending} className="flex min-h-12 items-center justify-center rounded-xl border-[1.5px] border-erreur px-4 font-semibold text-erreur disabled:opacity-60">
        {pending ? 'Demande en cours…' : 'Supprimer mon compte dans 14 jours'}
      </button>
    </form>
  )
}

export function CancelDeletionForm() {
  const [state, action, pending] = useActionState<SettingsState, FormData>(cancelDeletion, {})
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.message ? <Alert>{state.message}</Alert> : null}
      <SecondaryButton type="submit" disabled={pending}>
        {pending ? 'Annulation…' : 'Annuler la suppression'}
      </SecondaryButton>
    </form>
  )
}
