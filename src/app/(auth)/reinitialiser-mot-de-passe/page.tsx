import type { Metadata } from 'next'
import { AuthShell } from '@/components/ui'
import { ResetPasswordForm } from '../forms'

export const metadata: Metadata = { title: 'Nouveau mot de passe', robots: { index: false } }

export default function Page() {
  return (
    <AuthShell title="Choisissez un nouveau mot de passe">
      <ResetPasswordForm />
    </AuthShell>
  )
}
