import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BodyBlock, HeaderBlock, SideBlock, StickyBar, type FullData } from '@/components/public/blocks'
import { DemoNotice, OrgLogo, OutlineLink, PublicFooter, Stroke, ACTION_PATHS, VerifiedBadge, WhatsAppButton } from '@/components/public/parts'
import { formatPhone, telLink, whatsappLink } from '@/lib/public/links'
import { SIDE_BLOCKS, resolveLayout } from '@/lib/studio/layout'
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
  if (page.state === 'minimal') return <MinimalPage org={page.org} />
  return <FullPage page={page} />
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
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pt-10">
      {org.is_demo && <DemoNotice />}
      <div className="flex flex-col items-center gap-3 rounded-[22px] bg-white p-6 text-center">
        <OrgLogo src={logo} name={org.name} />
        <h1 className="font-titre text-2xl font-semibold">{org.name}</h1>
        {org.verified && <VerifiedBadge />}
      </div>
      <div className="mt-4 flex flex-col gap-2.5">
        {org.whatsapp && <WhatsAppButton href={whatsappLink(org.whatsapp)}>Écrire sur WhatsApp</WhatsAppButton>}
        {org.phone && (
          <a href={telLink(org.phone)} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white font-semibold">
            <Stroke path={ACTION_PATHS.call} /> Appeler · {formatPhone(org.phone)}
          </a>
        )}
        <OutlineLink href={`/${org.slug}/contact.vcf`} download>
          Enregistrer dans mes contacts
        </OutlineLink>
      </div>
      <PublicFooter />
    </main>
  )
}

// ------------------------------------------------------------- page complète
// La mise en page vient du Studio (version publiée) ou, à défaut, de la mise
// en page par défaut, identique à la page de l'étape 2.
function FullPage({ page }: { page: FullData }) {
  const layout = resolveLayout(page.layout, page.studio_blocks === 'all' ? 'all' : 'essentials')
  const header = layout.blocks.find((b) => b.type === 'header')
  const body = layout.blocks.filter((b) => b.type !== 'header')
  const side = body.filter((b) => SIDE_BLOCKS.includes(b.type))

  return (
    // Mobile : une colonne, dans l'ordre choisi (maquette « Page entreprise
    // mobile »). Ordinateur, à partir de 1024 px : couverture pleine largeur,
    // puis contenu et colonne de contact côte à côte.
    <div className="mx-auto max-w-3xl pb-28 lg:max-w-none lg:pb-0">
      {page.org.is_demo && <DemoNotice />}
      {header?.type === 'header' && <HeaderBlock block={header} page={page} />}

      <div className="lg:mx-auto lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-4 lg:px-2 lg:pb-8">
        <div className="min-w-0">
          {body.map((block) => (
            <BodyBlock key={block.id} block={block} page={page} />
          ))}
        </div>
        <aside className="min-w-0">
          {side.map((block) => (
            <SideBlock key={block.id} block={block} page={page} />
          ))}
        </aside>
      </div>

      <PublicFooter />
      <StickyBar page={page} withQuote={body.some((b) => b.type === 'quote')} />
    </div>
  )
}
