'use client'

import { useActionState } from 'react'
import { Alert, Field, PrimaryButton, SecondaryButton, SelectField, TextArea } from '@/components/ui'
import { formatXof } from '@/lib/content/format'
import { KIND_LABELS, METHODS, PERIOD_LABELS } from '@/lib/subscriptions/labels'
import { quoteOrGrant, revokeGrant, type GrantState, type RevokeState } from '../actions'

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Ouagadougou' })
const fmt = (iso: string) => dateFormat.format(new Date(iso))

export function GrantForm({ org, orgName, plans }: { org: string; orgName: string; plans: { code: string; name: string }[] }) {
  const [state, action, pending] = useActionState<GrantState, FormData>(quoteOrGrant, {})
  const q = state.quote

  if (state.done) {
    return (
      <div className="flex flex-col gap-3">
        <Alert tone="success">Offre enregistrée pour {orgName}, jusqu’au {fmt(state.done)}. La page publique est à jour.</Alert>
        <a href={`/admin/entreprises/${org}`} className="text-sm font-semibold text-vert-profond underline-offset-4 hover:underline">
          Nouvelle activation
        </a>
      </div>
    )
  }

  if (!q) {
    return (
      <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="org" value={org} />
        {state.message ? <Alert>{state.message}</Alert> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Offre" name="plan" defaultValue="business" error={state.errors?.plan}>
            {plans.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Période" name="period" defaultValue="monthly" error={state.errors?.period}>
            <option value="monthly">Mensuelle</option>
            <option value="annual">Annuelle (−20 %)</option>
          </SelectField>
          <Field label="Durée (mois ou années)" name="count" type="number" inputMode="numeric" min={1} max={36} defaultValue={1} error={state.errors?.count} />
        </div>
        <SecondaryButton type="submit" disabled={pending}>
          {pending ? 'Calcul…' : 'Voir les dates et le montant'}
        </SecondaryButton>
      </form>
    )
  }

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <input type="hidden" name="org" value={org} />
      <input type="hidden" name="step" value="confirm" />
      <input type="hidden" name="plan" value={q.plan_code} />
      <input type="hidden" name="period" value={q.billing_period} />
      <input type="hidden" name="count" value={q.period_count} />
      <input type="hidden" name="expected_kind" value={q.kind} />
      <input type="hidden" name="expected_start" value={q.starts_at} />
      <input type="hidden" name="expected_current" value={q.current_id ?? ''} />
      <input type="hidden" name="quote" value={JSON.stringify(q)} />
      {state.message ? <Alert>{state.message}</Alert> : null}

      <dl className="grid gap-2 rounded-xl bg-brume px-4 py-3 text-[15px] sm:grid-cols-2">
        <div>
          <dt className="text-[13px] text-ardoise">Entreprise</dt>
          <dd className="font-semibold">{orgName}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-ardoise">Opération</dt>
          <dd className="font-semibold">
            {KIND_LABELS[q.kind]} · {q.plan_name} {PERIOD_LABELS[q.billing_period].toLowerCase()} × {q.period_count}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-ardoise">Du</dt>
          <dd className="font-semibold">{fmt(q.starts_at)}</dd>
        </div>
        <div>
          <dt className="text-[13px] text-ardoise">Au (nouvelle échéance)</dt>
          <dd className="font-semibold">{fmt(q.ends_at)}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-[13px] text-ardoise">Montant indicatif à encaisser</dt>
          <dd className="font-semibold">
            {formatXof(q.amount)}
            {q.credit > 0 ? (
              <span className="font-normal text-ardoise">
                {' '}
                ({formatXof(q.base_amount)} moins {formatXof(q.credit)} pour les jours restants de l’offre actuelle)
              </span>
            ) : null}
          </dd>
        </div>
      </dl>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField label="Moyen d’encaissement" name="method" defaultValue="" error={state.errors?.method}>
          <option value="" disabled>
            Choisir…
          </option>
          {METHODS.map(([v, label]) => (
            <option key={v} value={v}>
              {label}
            </option>
          ))}
        </SelectField>
        <Field label="Montant encaissé (FCFA, facultatif)" name="amount" inputMode="numeric" defaultValue={String(q.amount)} hint="Pour « Offert », 0 est noté." error={state.errors?.amount} />
      </div>
      <Field label="Référence de transaction (facultatif)" name="reference" maxLength={80} error={state.errors?.reference} />
      <TextArea label="Motif" name="note" rows={2} maxLength={500} hint="Par exemple : « Paiement Orange Money reçu le 15 décembre »." error={state.errors?.note} />
      <p className="text-[13px] text-ardoise">
        L’application ne reçoit aucun paiement : vérifiez l’encaissement sur le compte de Bethel Digital avant de confirmer.
      </p>
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Enregistrement…' : `Activer jusqu’au ${fmt(q.ends_at)}`}
      </PrimaryButton>
    </form>
  )
}

export function RevokeForm({ org, grant }: { org: string; grant: string }) {
  const [state, action, pending] = useActionState<RevokeState, FormData>(revokeGrant, {})
  if (state.done) return <Alert tone="success">Activation annulée.</Alert>
  return (
    <details className="text-sm">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-erreur">Annuler cette activation</summary>
      <form action={action} className="mt-2 flex flex-col gap-3" noValidate>
        <input type="hidden" name="org" value={org} />
        <input type="hidden" name="grant" value={grant} />
        {state.message ? <Alert>{state.message}</Alert> : null}
        <Field label="Motif de l’annulation" name="reason" maxLength={500} error={state.errors?.reason} />
        <SecondaryButton type="submit" disabled={pending}>
          {pending ? 'Annulation…' : 'Confirmer l’annulation'}
        </SecondaryButton>
      </form>
    </details>
  )
}
