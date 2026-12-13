import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { PublicFooter } from '@/components/public/parts'
import { normalizeSupportCode } from '@/lib/supports/code'
import { resolveSupport } from '@/lib/supports/resolve'

export const metadata: Metadata = { title: 'Support inactif', robots: { index: false, follow: false } }

type Params = Promise<{ code: string }>

export function generateStaticParams() {
  return [{ code: '__modele' }]
}

export default function InactiveSupport({ params }: { params: Params }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="font-titre text-2xl font-semibold">Ce support n’est plus actif</h1>
      <p className="text-ardoise">Son propriétaire l’a désactivé. Le QR code ou la carte ne mène plus à aucune page.</p>
      <Suspense fallback={null}>
        <OrgLink params={params} />
      </Suspense>
      <PublicFooter />
    </main>
  )
}

async function OrgLink({ params }: { params: Params }) {
  const code = normalizeSupportCode((await params).code)
  if (!code) return null
  const support = await resolveSupport(code)
  const slug = support.status === 'disabled' ? support.org_slug : null
  if (!slug) return null
  return (
    <Link href={`/${slug}`} className="mt-2 flex min-h-11 items-center rounded-xl bg-vert px-5 font-semibold text-white hover:bg-vert-profond">
      Voir la page de l’entreprise
    </Link>
  )
}
