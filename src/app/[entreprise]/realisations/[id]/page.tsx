import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { BackLink, DemoNotice, PageSkeleton, PublicFooter, SoftLink } from '@/components/public/parts'
import { getPublicPage, getPublicProject, mediaUrl, normalizeSlug, siteUrl } from '@/lib/public/page-data'
import { ThemeRoot, publishedLayout } from '@/components/public/full-page'
import { quoteTarget } from '@/components/public/blocks'

type Params = Promise<{ entreprise: string; id: string }>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

export function generateStaticParams() {
  return [{ id: '__modele' }]
}

async function load(params: Params) {
  const { entreprise, id } = await params
  const slug = normalizeSlug(entreprise)
  const page = slug ? await getPublicPage(slug) : null
  const project = page && slug && UUID.test(id) ? await getPublicProject(slug, id) : null
  return { page, project }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { page, project } = await load(params)
  if (!page || !project || page.state !== 'full') return { robots: { index: false } }
  const cover = project.photos[0] ? mediaUrl(project.photos[0].path) : null
  return {
    title: { absolute: `${project.title} · ${page.org.name}` },
    description: project.description?.slice(0, 160) ?? undefined,
    alternates: { canonical: siteUrl(`/${page.org.slug}/realisations/${project.id}`) },
    robots: page.org.indexable ? undefined : { index: false, follow: false },
    openGraph: cover ? { images: [{ url: cover }] } : undefined,
  }
}

export default function ProjectPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProjectContent params={params} />
    </Suspense>
  )
}

async function ProjectContent({ params }: { params: Params }) {
  const { page, project } = await load(params)
  if (!page) notFound()
  if (!project || page.state !== 'full') redirect(`/${page.org.slug}/realisations`)
  const layout = publishedLayout(page)
  const org = page.org
  const subject = project.service ?? project.title
  const quote = quoteTarget(page, page.services.find((s) => s.title === project.service) ?? { id: '', title: subject })
  const meta = [project.category, project.location, project.completed_on?.slice(0, 4)].filter(Boolean).join(' · ')

  return (
    <ThemeRoot theme={layout.theme}>
      <main className="mx-auto max-w-3xl px-4 pb-6 pt-3">
        {org.is_demo && <DemoNotice />}
        <BackLink href={`/${org.slug}/realisations`}>Réalisations</BackLink>
        <h1 className="mt-2 break-words font-titre text-[26px] font-semibold leading-tight">{project.title}</h1>
        {meta && <p className="mt-1 text-sm text-ardoise">{meta}</p>}
        {project.photos.length > 0 && (
          <ul className="mt-4 flex flex-col gap-2.5">
            {project.photos.map((photo, i) => (
              <li key={photo.path} className="relative overflow-hidden rounded-2xl bg-brume" style={{ aspectRatio: photo.width && photo.height ? `${photo.width} / ${photo.height}` : '4 / 3' }}>
                <Image
                  src={mediaUrl(photo.path)!}
                  alt={photo.alt ?? `${project.title}, photo ${i + 1}`}
                  fill
                  priority={i === 0}
                  sizes="(min-width: 768px) 736px, 100vw"
                  className="object-cover"
                />
              </li>
            ))}
          </ul>
        )}
        {project.description && <p className="mt-4 whitespace-pre-line rounded-2xl bg-carte p-4 text-[15px] leading-relaxed">{project.description}</p>}
        {quote && (
          <div className="mt-4 rounded-2xl bg-carte p-4">
            <p className="text-[15px] font-semibold">Un projet similaire ?</p>
            <SoftLink href={quote.href} {...(quote.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="mt-2">
              Demander un devis
            </SoftLink>
          </div>
        )}
        <PublicFooter branding={layout.theme.branding} />
      </main>
    </ThemeRoot>
  )
}
