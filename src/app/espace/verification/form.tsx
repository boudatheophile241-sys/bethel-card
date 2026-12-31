'use client'

import { useActionState } from 'react'
import { Alert, Field, PrimaryButton } from '@/components/ui'
import { requestVerification, type VerificationState } from './actions'

export function VerificationForm() {
  const [state, action, pending] = useActionState<VerificationState, FormData>(requestVerification, {})
  if (state.done) return <Alert tone="success">Demande envoyée. Bethel Digital va l’examiner.</Alert>
  const e = state.errors ?? {}
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      <Field label="Numéro RCCM" name="rccm" maxLength={60} required defaultValue={state.values?.rccm} error={e.rccm} />
      <Field label="Numéro IFU (facultatif)" name="ifu" maxLength={60} defaultValue={state.values?.ifu} error={e.ifu} />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="document" className="text-sm font-semibold text-encre">
          Photo ou PDF du RCCM
        </label>
        <input
          id="document"
          name="document"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          aria-invalid={e.document ? true : undefined}
          aria-describedby={e.document ? 'document-erreur document-aide' : 'document-aide'}
          className="min-h-11 w-full text-[14px] file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-brume file:px-3 file:font-semibold file:text-vert-profond"
        />
        <p id="document-aide" className="text-[13px] text-ardoise">
          Seule l’équipe Bethel Digital peut l’ouvrir. Il n’est jamais affiché sur votre page.
        </p>
        {e.document ? (
          <p id="document-erreur" className="text-[13px] font-medium text-erreur">
            {e.document}
          </p>
        ) : null}
      </div>
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Envoi…' : 'Demander le badge'}
      </PrimaryButton>
    </form>
  )
}
