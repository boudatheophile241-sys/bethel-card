import type { Metadata } from 'next'
import { AuthShell } from '@/components/ui'
import { SignUpForm } from '../forms'

export const metadata: Metadata = { title: 'Créer un compte' }

export default function Page() {
  return (
    <AuthShell
      title="Créer votre compte"
      subtitle="Ensuite, nous créons ensemble la page de votre entreprise. Elle est en ligne en quelques minutes."
    >
      <SignUpForm />
    </AuthShell>
  )
}
