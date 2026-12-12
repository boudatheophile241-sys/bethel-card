'use client'

import { useActionState } from 'react'
import { Alert, SecondaryButton } from '@/components/ui'
import { resendVerification, type ResendState } from './actions'

export function ResendVerification() {
  const [state, action, pending] = useActionState(resendVerification, {} as ResendState)
  return (
    <form action={action} className="mt-3 flex flex-col gap-3">
      {state.message ? <Alert tone={state.tone === 'error' ? 'error' : 'success'}>{state.message}</Alert> : null}
      <SecondaryButton type="submit" disabled={pending} className="self-start">
        {pending ? 'Envoi…' : 'Renvoyer le lien'}
      </SecondaryButton>
    </form>
  )
}
