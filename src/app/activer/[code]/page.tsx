import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { Logo } from '@/components/ui'
import { formatSupportCode, normalizeSupportCode } from '@/lib/supports/code'

// Étape 3a : page d'arrivée d'un code non attribué. Le parcours d'activation
// (connexion, choix de la destination) arrive à l'étape 3b ; d'ici là, cette
// page dit simplement les choses, sans faire semblant d'activer.

export const metadata: Metadata = { title: 'Support à activer', robots: { index: false, follow: false } }

type Params = Promise<{ code: string }>

export function generateStaticParams() {
  return [{ code: '__modele' }]
}

export default function ActivateSupport({ params }: { params: Params }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <h1 className="font-titre text-2xl font-semibold">Ce support n’est pas encore activé</h1>
      <Suspense fallback={null}>
        <CodeLine params={params} />
      </Suspense>
      <p className="text-ardoise">
        Il n’est rattaché à aucune entreprise pour le moment. Si vous venez de le recevoir, Bethel Digital vous
        accompagne pour l’activer.
      </p>
      <Link href="/" className="flex min-h-11 items-center font-semibold text-vert">
        Découvrir Bethel Card
      </Link>
    </main>
  )
}

async function CodeLine({ params }: { params: Params }) {
  const code = normalizeSupportCode((await params).code)
  if (!code) return null
  return <p className="rounded-xl bg-brume px-3 py-1.5 font-mono text-sm font-semibold text-vert-profond">Code {formatSupportCode(code)}</p>
}
