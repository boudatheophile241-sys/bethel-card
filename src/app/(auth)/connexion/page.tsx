import type { Metadata } from 'next'
import { AuthShell } from '@/components/ui'
import { SignInForm } from '../forms'

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } }

export default function Page() {
  return (
    <AuthShell title="Connexion" subtitle="Accédez à l'espace de votre entreprise.">
      <SignInForm />
    </AuthShell>
  )
}
