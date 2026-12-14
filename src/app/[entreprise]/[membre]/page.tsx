import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import { ACTION_PATHS, BackLink, DemoNotice, MemberAvatar, OutlineLink, PageSkeleton, PublicFooter, Stroke, WhatsAppButton } from '@/components/public/parts'
import { formatPhone, mailtoLink, telLink, whatsappLink } from '@/lib/public/links'
import { getPublicPage, mediaUrl, normalizeSlug, siteUrl } from '@/lib/public/page-data'
import { ThemeRoot, publishedLayout } from '@/components/public/full-page'
import { Measure } from '@/components/public/measure'

type Params = Promise<{ entreprise: string; membre: string }>

export function generateStaticParams() {
  return [{ membre: '__modele' }]
}

async function load(params: Params) {
  const { entreprise, membre } = await params
  const slug = normalizeSlug(entreprise)
  const page = slug ? await getPublicPage(slug) : null
  if (!page) return { page: null, member: null, index: -1 }
  const team = page.state === 'full' ? page.team : []
  const index = team.findIndex((m) => m.slug === decodeURIComponent(membre).toLowerCase() && m.has_own_page)
  return { page, member: index >= 0 ? team[index]! : null, index }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { page, member } = await load(params)
  if (!page || !member || page.state !== 'full') return { robots: { index: false } }
  const name = `${member.first_name} ${member.last_name}`.trim()
  return {
    title: { absolute: `${name} · ${page.org.name}` },
    description: [member.job_title, page.org.name].filter(Boolean).join(', '),
    alternates: { canonical: siteUrl(`/${page.org.slug}/${member.slug}`) },
    robots: page.org.indexable ? undefined : { index: false, follow: false },
  }
}

export default function MemberPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <MemberContent params={params} />
    </Suspense>
  )
}

async function MemberContent({ params }: { params: Params }) {
  const { page, member, index } = await load(params)
  if (!page) notFound()
  // Fiche en brouillon, masquée, sans page propre ou inconnue : la page de
  // l'entreprise (ADR 0009), sans dire pourquoi.
  if (!member || page.state !== 'full') redirect(`/${page.org.slug}`)
  const layout = publishedLayout(page)

  const org = page.org
  const name = `${member.first_name} ${member.last_name}`.trim()
  const whatsapp = member.whatsapp ?? org.whatsapp
  const phone = member.phone ?? org.phone

  return (
    <ThemeRoot theme={layout.theme}>
      <main className="mx-auto max-w-md px-4 pb-6 pt-3">
        {org.is_demo && <DemoNotice />}
        <Measure slug={org.slug} member={member.slug} />
        <BackLink href={`/${org.slug}`}>{org.name}</BackLink>
        <div className="mt-2 flex flex-col items-center gap-1.5 rounded-3xl bg-nuit px-5 py-7 text-center text-white">
          <MemberAvatar photo={mediaUrl(member.photo)} name={name} index={index} size="xl" />
          <h1 className="mt-3 font-titre text-2xl font-semibold">{name}</h1>
          {member.job_title && <p className="text-[15px] text-[#B9CBC3]">{member.job_title}</p>}
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-menthe">
            {[member.department, org.name].filter(Boolean).join(' · ')}
          </p>
        </div>
        {member.bio && <p className="mt-3 whitespace-pre-line rounded-2xl bg-carte p-4 text-[15px] leading-relaxed">{member.bio}</p>}
        <div className="mt-3.5 flex flex-col gap-2.5">
          {whatsapp && <WhatsAppButton href={whatsappLink(whatsapp, `Bonjour ${member.first_name}, `)}>Écrire sur WhatsApp</WhatsAppButton>}
          <div className="grid grid-cols-2 gap-2.5">
            {phone && (
              <a href={telLink(phone)} aria-label={`Appeler ${formatPhone(phone)}`} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-carte font-semibold">
                <Stroke path={ACTION_PATHS.call} /> Appeler
              </a>
            )}
            {member.email && (
              <a href={mailtoLink(member.email)} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-carte font-semibold">
                <Stroke path={ACTION_PATHS.mail} /> E-mail
              </a>
            )}
          </div>
          <OutlineLink href={`/${org.slug}/${member.slug}/contact.vcf`} download>
            <Stroke path={ACTION_PATHS.contact} />
            Enregistrer le contact
          </OutlineLink>
        </div>
        <PublicFooter branding={layout.theme.branding} />
      </main>
    </ThemeRoot>
  )
}
