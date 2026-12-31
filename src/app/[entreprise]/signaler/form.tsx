'use client'

import { useActionState } from 'react'
import { Captcha } from '@/components/public/captcha'
import { Alert, Field, PrimaryButton, SelectField, TextArea } from '@/components/ui'
import { REPORT_CATEGORIES } from '@/lib/moderation/labels'
import { submitReport, type ReportState } from './actions'

export function ReportForm({ slug, siteKey }: { slug: string; siteKey: string }) {
  const [state, action, pending] = useActionState<ReportState, FormData>(submitReport.bind(null, slug), {})
  if (state.sent) {
    return (
      <div className="mt-4">
        <Alert tone="success">Merci. Votre signalement est transmis à l’équipe Bethel Digital, qui va l’examiner.</Alert>
      </div>
    )
  }
  const v = state.values ?? {}
  const e = state.errors ?? {}
  return (
    <form action={action} className="mt-4 flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      <SelectField key={v.category} label="Motif" name="category" defaultValue={v.category ?? ''} required error={e.category}>
        <option value="" disabled>
          Choisir…
        </option>
        {REPORT_CATEGORIES.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      <TextArea label="Que se passe-t-il ?" name="message" rows={5} maxLength={1000} required defaultValue={v.message} error={e.message} hint="1 000 caractères au plus." />
      <Field
        label="Votre e-mail ou numéro (facultatif)"
        name="contact"
        maxLength={200}
        defaultValue={v.contact}
        error={e.contact}
        hint="Seulement si vous acceptez que Bethel Digital vous recontacte. L’entreprise ne le verra pas."
      />
      <Captcha siteKey={siteKey} resetKey={state} />
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Envoi…' : 'Envoyer le signalement'}
      </PrimaryButton>
    </form>
  )
}
