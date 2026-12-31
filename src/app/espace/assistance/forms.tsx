'use client'

import { useActionState, useState } from 'react'
import { Alert, PrimaryButton, TextArea } from '@/components/ui'
import { closeAccess, openAccess, type AccessState } from './actions'

export function OpenAccessForm() {
  const [state, action, pending] = useActionState<AccessState, FormData>(openAccess, {})
  const [reason, setReason] = useState('')
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      <TextArea
        label="Pourquoi avez-vous besoin d’aide ?"
        name="reason"
        rows={3}
        maxLength={500}
        placeholder="Exemple : je ne retrouve pas une demande reçue hier."
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        error={state.errors?.reason}
      />
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Ouverture…' : 'Autoriser pendant 2 heures'}
      </PrimaryButton>
    </form>
  )
}

export function CloseAccessForm() {
  const [state, action, pending] = useActionState<AccessState, FormData>(closeAccess, {})
  return (
    <form action={action} className="flex flex-col gap-3">
      {state.message ? <Alert>{state.message}</Alert> : null}
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Fermeture…' : 'Fermer l’accès maintenant'}
      </PrimaryButton>
    </form>
  )
}
