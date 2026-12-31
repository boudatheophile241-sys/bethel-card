import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { BackLink, PageSkeleton, PublicFooter } from '@/components/public/parts'
import { getPublicPage, normalizeSlug } from '@/lib/public/page-data'
import { ReportForm } from './form'

// Signaler une page (étape 6b). Page de Bethel Card, sans le thème de
// l'entreprise ; captcha chargé ici seulement, jamais sur la page publique.

type Params = Promise<{ entreprise: string }>

export const metadata: Metadata = { title: 'Signaler une page', robots: { index: false, follow: false } }

export function generateStaticParams() {
  return [{ entreprise: '__modele' }]
}

export default function ReportPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Report params={params} />
    </Suspense>
  )
}

async function Report({ params }: { params: Params }) {
  const slug = normalizeSlug((await params).entreprise)
  const page = slug ? await getPublicPage(slug) : null
  if (!page) notFound()
  if (page.state === 'suspended') redirect(`/${page.org.slug}`)
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  return (
    <main className="mx-auto max-w-xl px-4 pb-6 pt-3">
      <BackLink href={`/${page.org.slug}`}>{page.org.name}</BackLink>
      <h1 className="mt-2 font-titre text-[26px] font-semibold">Signaler cette page</h1>
      <p className="mt-1.5 text-[15px] leading-relaxed text-ardoise">
        Votre message est lu par l’équipe Bethel Digital, qui gère Bethel Card. {page.org.name} n’en est pas informée.
      </p>
      {siteKey ? (
        <ReportForm slug={page.org.slug} siteKey={siteKey} />
      ) : (
        <p className="mt-4 text-[15px]">Le formulaire est momentanément indisponible. Réessayez plus tard.</p>
      )}
      <PublicFooter />
    </main>
  )
}
