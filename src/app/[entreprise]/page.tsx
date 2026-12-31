import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { FullPage, publishedLayout } from '@/components/public/full-page'
import { Measure } from '@/components/public/measure'
import { RevealOnScroll } from '@/components/reveal'
import { DemoNotice, CoverArt, OrgLogo, OutlineLink, PublicFooter, Stroke, ACTION_PATHS, VerifiedBadge, WhatsAppButton } from '@/components/public/parts'
import { formatPhone, telLink, whatsappLink } from '@/lib/public/links'
import { getPublicPage, mediaUrl, normalizeSlug, siteUrl, type PublicOrgBase } from '@/lib/public/page-data'

type Params = Promise<{ entreprise: string }>

// Adresse fictive pour la validation du rendu au build (aucune page réelle n'est
// construite d'avance : chaque page est rendue à la première visite puis mise
// en cache, et revalidée à chaque modification).
export function generateStaticParams() {
  return [{ entreprise: '__modele' }]
}

async function load(params: Params) {
  const slug = normalizeSlug((await params).entreprise)
  return slug ? getPublicPage(slug) : null
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const page = await load(params)
  if (!page) return { title: 'Page introuvable', robots: { index: false } }
  if (page.state === 'suspended') return { title: page.org.name, robots: { index: false, follow: false } }

  const org = page.org
  const description =
    (page.state === 'full' ? page.org.tagline || page.org.description : null) ?? `Contactez ${org.name} sur WhatsApp ou par téléphone.`
  const image = page.state === 'full' ? mediaUrl(page.org.cover) ?? mediaUrl(org.logo) : mediaUrl(org.logo)
  return {
    title: { absolute: org.name },
    description,
    alternates: { canonical: siteUrl(`/${org.slug}`) },
    robots: org.indexable ? undefined : { index: false, follow: false },
    openGraph: {
      type: 'website',
      locale: 'fr_BF',
      siteName: 'Bethel Card',
      title: org.name,
      description,
      url: siteUrl(`/${org.slug}`),
      images: image ? [{ url: image }] : undefined,
    },
  }
}

// Pas de Suspense autour du contenu : la première visite d'une adresse attend le
// rendu (une fois), puis la page entière est servie depuis le cache avec son
// contenu directement dans le HTML, affiché sans attendre de script (3G).
export default function CompanyPage({ params }: { params: Params }) {
  return <CompanyContent params={params} />
}

async function CompanyContent({ params }: { params: Params }) {
  const page = await load(params)
  if (!page) notFound()
  if (page.state === 'suspended') return <Suspended name={page.org.name} />
  // Mesure (étape 5c) : page publique seulement, jamais l'aperçu du Studio.
  const measure = <Measure slug={page.org.slug} />
  if (page.state === 'minimal')
    return (
      <>
        <MinimalPage org={page.org} />
        {measure}
      </>
    )
  return (
    <>
      <FullPage page={page} layout={publishedLayout(page)} />
      <RevealOnScroll />
      {measure}
    </>
  )
}

// ------------------------------------------------------------------ états
function Suspended({ name }: { name: string }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="font-titre text-2xl font-semibold">{name}</h1>
      <p className="text-ardoise">Cette page est momentanément indisponible.</p>
      <PublicFooter />
    </main>
  )
}

/** Offre expirée : nom, téléphone, WhatsApp, enregistrer le contact (CLAUDE.md § 3). */
function MinimalPage({ org }: { org: PublicOrgBase }) {
  const logo = mediaUrl(org.logo)
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      {org.is_demo && <DemoNotice />}
      <div className="relative h-40">
        <CoverArt />
      </div>
      <div className="px-4">
      <div className="entree relative -mt-14 flex flex-col items-center gap-3 rounded-3xl bg-carte p-6 text-center shadow-[0_10px_30px_rgba(10,31,23,0.10)]">
        <span className="entree-logo -mt-12">
          <OrgLogo src={logo} name={org.name} />
        </span>
        <h1 className="font-titre text-2xl font-semibold">{org.name}</h1>
        {org.verified && <VerifiedBadge />}
      </div>
      <div className="mt-4 flex flex-col gap-2.5">
        {org.whatsapp && <WhatsAppButton href={whatsappLink(org.whatsapp)}>Écrire sur WhatsApp</WhatsAppButton>}
        {org.phone && (
          <a href={telLink(org.phone)} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-carte font-semibold">
            <Stroke path={ACTION_PATHS.call} /> Appeler · {formatPhone(org.phone)}
          </a>
        )}
        <OutlineLink href={`/${org.slug}/contact.vcf`} download>
          Enregistrer dans mes contacts
        </OutlineLink>
      </div>
      </div>
      <PublicFooter reportSlug={org.slug} />
    </main>
  )
}
