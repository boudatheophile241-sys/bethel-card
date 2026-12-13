import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { BackLink, DemoNotice, PageSkeleton, ProjectCard, PublicFooter } from '@/components/public/parts'
import { getPublicPage, normalizeSlug, siteUrl } from '@/lib/public/page-data'
import { ThemeRoot, publishedLayout } from '@/components/public/full-page'

type Params = Promise<{ entreprise: string }>
type Search = Promise<{ categorie?: string | string[] }>

export function generateStaticParams() {
  return [{ entreprise: '__modele' }]
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const slug = normalizeSlug((await params).entreprise)
  const page = slug ? await getPublicPage(slug) : null
  if (!page || page.state !== 'full') return { robots: { index: false } }
  return {
    title: { absolute: `Réalisations · ${page.org.name}` },
    alternates: { canonical: siteUrl(`/${page.org.slug}/realisations`) },
    robots: page.org.indexable ? undefined : { index: false, follow: false },
  }
}

export default function ProjectsPage({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Projects params={params} searchParams={searchParams} />
    </Suspense>
  )
}

async function Projects({ params, searchParams }: { params: Params; searchParams: Search }) {
  const slug = normalizeSlug((await params).entreprise)
  const page = slug ? await getPublicPage(slug) : null
  if (!page) notFound()
  if (page.state !== 'full' || page.projects.length === 0) redirect(`/${page.org.slug}`)
  const layout = publishedLayout(page)

  const raw = (await searchParams).categorie
  const current = typeof raw === 'string' ? raw : null
  const categories = [...new Set(page.projects.map((p) => p.category).filter((c): c is string => !!c))]
  const shown = current ? page.projects.filter((p) => p.category === current) : page.projects
  const base = `/${page.org.slug}/realisations`
  const chip = (on: boolean) =>
    `flex h-11 shrink-0 items-center rounded-full border-[1.5px] px-3.5 text-[13px] whitespace-nowrap ${
      on ? 'border-encre bg-encre font-semibold text-neige' : 'border-champ bg-carte font-medium text-encre'
    }`

  return (
    <ThemeRoot theme={layout.theme}>
      <main className="mx-auto max-w-3xl px-4 pb-6 pt-3">
        {page.org.is_demo && <DemoNotice />}
        <BackLink href={`/${page.org.slug}`}>{page.org.name}</BackLink>
        <h1 className="mt-2 font-titre text-[26px] font-semibold">Nos réalisations</h1>
        {categories.length > 1 && (
          <nav aria-label="Filtrer par catégorie" className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
            <Link href={base} className={chip(!current)} aria-current={!current ? 'page' : undefined}>
              Toutes
            </Link>
            {categories.map((c) => (
              <Link key={c} href={`${base}?categorie=${encodeURIComponent(c)}`} className={chip(current === c)} aria-current={current === c ? 'page' : undefined}>
                {c}
              </Link>
            ))}
          </nav>
        )}
        <ul className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {shown.map((p) => (
            <li key={p.id}>
              <ProjectCard slug={page.org.slug} project={p} />
            </li>
          ))}
        </ul>
        {shown.length === 0 && <p className="mt-6 text-center text-ardoise">Aucune réalisation dans cette catégorie.</p>}
        <PublicFooter branding={layout.theme.branding} />
      </main>
    </ThemeRoot>
  )
}
