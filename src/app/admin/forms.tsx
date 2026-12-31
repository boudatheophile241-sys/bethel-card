'use client'

import { useActionState } from 'react'
import { Alert, Checkbox, Field, PrimaryButton, SelectField, TextArea } from '@/components/ui'
import { SUPPORT_TYPES } from '@/lib/supports/labels'
import { createBatch, startTotpEnrollment, verifyTotp, type BatchState, type EnrollState, type VerifyState } from './actions'

export function VerifyTotpForm({ factorId }: { factorId: string }) {
  const [state, action, pending] = useActionState<VerifyState, FormData>(verifyTotp, {})
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="factorId" value={factorId} />
      {state.message ? <Alert>{state.message}</Alert> : null}
      <Field label="Code à 6 chiffres" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required />
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Vérification…' : 'Valider'}
      </PrimaryButton>
    </form>
  )
}

export function EnrollTotp() {
  const [state, start, pending] = useActionState<EnrollState>(startTotpEnrollment, {})
  if (!state.factorId) {
    return (
      <form action={start} className="flex flex-col gap-4">
        {state.message ? <Alert>{state.message}</Alert> : null}
        <p className="text-[15px] text-ardoise">
          Installez une application d’authentification sur votre téléphone (Google Authenticator, Microsoft
          Authenticator ou 2FAS), puis commencez.
        </p>
        <PrimaryButton type="submit" disabled={pending}>
          {pending ? 'Préparation…' : 'Commencer'}
        </PrimaryButton>
      </form>
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] text-ardoise">Dans l’application, ajoutez un compte en scannant ce QR code :</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- QR fourni par Supabase sous forme de données */}
      <img src={state.qr} alt="QR code à scanner avec l’application d’authentification" width={320} height={320} className="h-auto w-full max-w-80 self-center rounded-xl border border-bordure bg-white p-4" />
      <div className="flex flex-col gap-2 text-sm text-ardoise">
        <p>
          Impossible de scanner ? Dans l’application, choisissez « Saisir une clé de configuration », puis recopiez cette
          clé (type : basée sur l’heure) :
        </p>
        <p className="rounded-xl bg-neige p-3 text-center font-mono text-lg font-semibold text-encre">
          {state.secret?.match(/.{1,4}/g)?.join(' ')}
        </p>
      </div>
      <VerifyTotpForm factorId={state.factorId} />
    </div>
  )
}

export function BatchForm({ provisional }: { provisional: boolean }) {
  const [state, action, pending] = useActionState<BatchState, FormData>(createBatch, {})
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      <Field label="Libellé du lot" name="label" maxLength={120} required error={state.errors?.label} hint="Pour qui, quoi, quand : « Cartes AGM, décembre »." />
      <SelectField label="Type de support" name="type" defaultValue="card" error={state.errors?.type}>
        {SUPPORT_TYPES.map((t) => (
          <option key={t.value} value={t.value}>
            {t.label}
          </option>
        ))}
      </SelectField>
      <Field label="Nombre de codes" name="quantity" type="number" inputMode="numeric" min={1} max={100} defaultValue={1} required error={state.errors?.quantity} />
      <Checkbox name="has_nfc" label="Avec puce NFC" hint="La puce sera programmée avec l’adresse du code suivie de ?n=1." />
      {provisional ? (
        <Alert tone="info">Domaine provisoire : les codes sont créés en mode essai, à ne pas imprimer pour un client.</Alert>
      ) : (
        <Checkbox name="is_test" label="Codes d’essai" hint="Jamais imprimés pour un client." />
      )}
      <TextArea label="Notes (facultatif)" name="notes" rows={2} maxLength={1000} error={state.errors?.notes} />
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Création…' : 'Créer le lot'}
      </PrimaryButton>
    </form>
  )
}
