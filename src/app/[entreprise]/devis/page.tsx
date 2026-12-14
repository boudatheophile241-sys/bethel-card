import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { BackLink, DemoNotice, OutlineLink, PageSkeleton, PublicFooter, WhatsAppButton } from '@/components/public/parts'
import { ThemeRoot, publishedLayout } from '@/components/public/full-page'
import { formatPhone, quoteMessage, telLink, whatsappLink } from '@/lib/public/links'
import { getPublicPage, normalizeSlug } from '@/lib/public/page-data'
import { QuoteForm } from './form'

// Formulaire de demande de devis (étape 5a). Le captcha Turnstile n'est chargé
// que sur cette page, jamais sur la page de l'entreprise (ADR 0008).

type Params = Promise<{ entreprise: string }>
type Search = Promise<{ service?: string | string[]; via?: string | string[]; n?: string | string[] }>

export function generateStaticParams() {
  return [{ entreprise: '__modele' }]
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const slug = normalizeSlug((await params).entreprise)
  const page = slug ? await getPublicPage(slug) : null
  if (!page || page.state === 'suspended') return { robots: { index: false } }
  return { title: { absolute: `Demander un devis · ${page.org.name}` }, robots: { index: false, follow: false } }
}

export default function QuotePage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Quote params={params} searchParams={searchParams} />
    </Suspense>
  )
}

const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined)

async function Quote({ params, searchParams }: { params: Params; searchParams: Search }) {
  const slug = normalizeSlug((await params).entreprise)
  const page = slug ? await getPublicPage(slug) : null
  if (!page) notFound()
  if (page.state === 'suspended') redirect(`/${page.org.slug}`)
  const { org } = page
  const search = await searchParams
  const via = one(search.via)
  const nfc = one(search.n) === '1'
  const services = page.state === 'full' ? page.services.map((s) => ({ id: s.id, title: s.title })) : []
  const preselected = services.find((s) => s.id === one(search.service))?.id
  const accepts = page.state === 'full' && page.accepts_leads === true
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
  const layout = page.state === 'full' ? publishedLayout(page) : null

  const content = (
    <main className="mx-auto max-w-xl px-4 pb-6 pt-3">
      {org.is_demo && <DemoNotice />}
      <BackLink href={`/${org.slug}`}>{org.name}</BackLink>
      <h1 className="mt-2 font-titre text-[26px] font-semibold">Demander un devis</h1>
      {accepts && siteKey ? (
        <>
          <p className="mt-1.5 text-[15px] leading-relaxed text-ardoise">
            Décrivez votre besoin : votre demande est transmise à {org.name}, qui vous répond sur WhatsApp.
          </p>
          <QuoteForm slug={org.slug} orgName={org.name} services={services} preselected={preselected} via={via} nfc={nfc} siteKey={siteKey} />
        </>
      ) : (
        // Formulaire fermé (offre, adresse non confirmée, captcha non configuré) :
        // WhatsApp et Appel à la place (Q 25).
        <div className="mt-4 flex flex-col gap-2.5">
          <p className="text-[15px] leading-relaxed text-ardoise">Contactez {org.name} directement :</p>
          {org.whatsapp && <WhatsAppButton href={whatsappLink(org.whatsapp, quoteMessage(org.name))}>Écrire sur WhatsApp</WhatsAppButton>}
          {org.phone && <OutlineLink href={telLink(org.phone)}>Appeler le {formatPhone(org.phone)}</OutlineLink>}
        </div>
      )}
      <PublicFooter branding={layout?.theme.branding ?? true} />
    </main>
  )
  return layout ? <ThemeRoot theme={layout.theme}>{content}</ThemeRoot> : <div className="min-h-dvh bg-neige text-encre">{content}</div>
}
