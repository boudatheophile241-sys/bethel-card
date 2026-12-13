'use client'

import { useActionState } from 'react'
import { Alert, Field, PrimaryButton, TextLink } from '@/components/ui'
import { forgotPassword, resetPassword, signIn, signUp, type FormState } from './actions'

const initial: FormState = {}

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, initial)
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Prénom" name="firstName" autoComplete="given-name" required defaultValue={state.values?.firstName} error={state.errors?.firstName} />
        <Field label="Nom" name="lastName" autoComplete="family-name" required defaultValue={state.values?.lastName} error={state.errors?.lastName} />
      </div>
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email} error={state.errors?.email} />
      <Field
        label="Mot de passe"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        error={state.errors?.password}
        hint="Au moins 8 caractères, avec des lettres et des chiffres."
      />
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Création du compte…' : 'Créer mon compte'}
      </PrimaryButton>
      <p className="text-center text-sm text-ardoise">
        Déjà inscrit ? <TextLink href="/connexion">Se connecter</TextLink>
      </p>
    </form>
  )
}

export function SignInForm({ next }: { next?: string | null }) {
  const [state, action, pending] = useActionState(signIn, initial)
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {next ? <input type="hidden" name="suite" value={next} /> : null}
      {state.message ? <Alert>{state.message}</Alert> : null}
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email} error={state.errors?.email} />
      <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" required error={state.errors?.password} />
      <div className="-mt-1 text-right text-sm">
        <TextLink href="/mot-de-passe-oublie">Mot de passe oublié ?</TextLink>
      </div>
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Connexion…' : 'Se connecter'}
      </PrimaryButton>
      <p className="text-center text-sm text-ardoise">
        Pas encore de compte ? <TextLink href="/inscription">Créer un compte</TextLink>
      </p>
    </form>
  )
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(forgotPassword, initial)
  if (state.success) return <Alert tone="success">{state.success}</Alert>
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.values?.email} error={state.errors?.email} />
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Envoi…' : 'Recevoir un lien'}
      </PrimaryButton>
      <p className="text-center text-sm">
        <TextLink href="/connexion">Retour à la connexion</TextLink>
      </p>
    </form>
  )
}

export function ResetPasswordForm() {
  const [state, action, pending] = useActionState(resetPassword, initial)
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      <Field label="Nouveau mot de passe" name="password" type="password" autoComplete="new-password" required error={state.errors?.password} hint="Au moins 8 caractères, avec des lettres et des chiffres." />
      <Field label="Confirmer le mot de passe" name="confirm" type="password" autoComplete="new-password" required error={state.errors?.confirm} />
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Enregistrement…' : 'Enregistrer le mot de passe'}
      </PrimaryButton>
    </form>
  )
}
