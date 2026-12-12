import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { AuthShell } from '@/components/ui'
import { listMemberships } from '@/lib/auth/guards'
import { CreateOrganizationForm } from './form'

export const metadata: Metadata = { title: 'Créer votre page', robots: { index: false } }

async function Gate() {
  // Redirige vers la connexion si besoin ; un utilisateur qui a déjà une
  // organisation va directement dans son espace.
  const memberships = await listMemberships()
  if (memberships.length > 0) redirect('/espace')
  return <CreateOrganizationForm />
}

export default function Page() {
  return (
    <AuthShell
      title="Présentez votre entreprise"
      subtitle="Ces informations suffisent pour mettre votre page en ligne. Vous la compléterez ensuite."
    >
      <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
        <Gate />
      </Suspense>
    </AuthShell>
  )
}
