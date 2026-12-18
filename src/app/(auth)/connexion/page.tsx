import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Alert, AuthShell } from '@/components/ui'
import { safeNextPath } from '@/lib/auth/next-path'
import { RecoveryForward } from '@/components/recovery-forward'
import { SignInForm } from '../forms'

export const metadata: Metadata = { title: 'Connexion', robots: { index: false } }

type Search = Promise<{ suite?: string; raison?: string }>

const REASONS: Record<string, string> = {
  'lien-expire': 'Ce lien a expiré. Connectez-vous, ou demandez un nouveau lien.',
  'activer-support': 'Connectez-vous pour rattacher ce support à votre entreprise.',
}

async function Form({ searchParams }: { searchParams: Search }) {
  const { suite, raison } = await searchParams
  const reason = raison ? REASONS[raison] : undefined
  return (
    <>
      {reason ? <Alert tone="info">{reason}</Alert> : null}
      <SignInForm next={safeNextPath(suite)} />
    </>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <AuthShell title="Connexion" subtitle="Accédez à l'espace de votre entreprise.">
      <div className="flex flex-col gap-4">
        <RecoveryForward />
        <Suspense fallback={<SignInForm />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </AuthShell>
  )
}
