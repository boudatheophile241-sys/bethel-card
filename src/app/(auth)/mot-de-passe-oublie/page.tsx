import type { Metadata } from 'next'
import { AuthShell } from '@/components/ui'
import { ForgotPasswordForm } from '../forms'

export const metadata: Metadata = { title: 'Mot de passe oublié', robots: { index: false } }

export default function Page() {
  return (
    <AuthShell title="Mot de passe oublié" subtitle="Indiquez votre adresse e-mail : nous vous envoyons un lien pour en choisir un nouveau.">
      <ForgotPasswordForm />
    </AuthShell>
  )
}
