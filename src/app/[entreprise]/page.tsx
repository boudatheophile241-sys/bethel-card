import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isIconName } from '@/components/icons'
import { OpenNow, ShareButton } from '@/components/public/client'
import {
  ACTION_PATHS,
  CoverArt,
  DemoNotice,
  DesktopAction,
  MemberAvatar,
  OrgLogo,
  OutlineLink,
  ProjectCard,
  PublicFooter,
  QuickAction,
  Section,
  ServiceIcon,
  SoftLink,
  Stroke,
  VerifiedBadge,
  WhatsAppButton,
} from '@/components/public/parts'
import { productPrice } from '@/lib/content/format'
import { hoursLines } from '@/lib/public/hours'
import { displayHost, formatPhone, mailtoLink, quoteMessage, safeHttps, telLink, whatsappLink } from '@/lib/public/links'
import {
  getPublicPage,
  mediaUrl,
  normalizeSlug,
  siteUrl,
  type PublicMember,
  type PublicOrgBase,
  type PublicPage,
} from '@/lib/public/page-data'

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
type FullData = Extract<PublicPage, { state: 'full' }>

function groupTeam(team: PublicMember[]) {
  const groups = new Map<string, { name: string | null; position: number; members: PublicMember[] }>()
  for (const m of team) {
    const key = m.department ?? ''
    const group = groups.get(key) ?? { name: m.department, position: m.department_position ?? 9999, members: [] }
    group.members.push(m)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => a.position - b.position)
}

function FullPage({ page }: { page: FullData }) {
  const { org, services, products, projects, team } = page
  const cover = mediaUrl(org.cover)
  const website = safeHttps(org.website_url)
  const directions = safeHttps(org.directions_url)
  const quote = org.whatsapp ? whatsappLink(org.whatsapp, quoteMessage(org.name)) : null
  const place = org.city ?? org.service_area
  const phones = [org.phone, ...(org.extra_phones ?? [])].filter((p, i, all): p is string => !!p && all.indexOf(p) === i)
  const lines = hoursLines(org.opening_hours)
  const teamGroups = groupTeam(team)
  let memberIndex = 0

  return (
    // Mobile : une colonne (maquette « Page entreprise mobile »). Ordinateur, à
    // partir de 1024 px : couverture pleine largeur, puis contenu et colonne de
    // contact côte à côte (maquette « Page entreprise ordinateur »).
    <div className="mx-auto max-w-3xl pb-28 lg:max-w-none lg:pb-0">
      {org.is_demo && <DemoNotice />}
      <header>
        <div className="relative h-44 bg-nuit sm:h-56 lg:h-72">
          {cover ? <Image src={cover} alt="" fill priority sizes="100vw" className="object-cover" /> : <CoverArt />}
          <div className="absolute inset-x-3.5 top-3.5 flex items-start justify-between gap-2 lg:inset-x-6 lg:top-5">
            {place ? (
              <span className="rounded-full bg-nuit/80 px-2.5 py-1.5 text-xs font-semibold text-white">{place}</span>
            ) : (
              <span />
            )}
            <ShareButton title={org.name} url={siteUrl(`/${org.slug}`)} />
          </div>
        </div>
        <div className="lg:mx-auto lg:max-w-6xl lg:px-2">
          <div className="relative mx-4 -mt-14 flex flex-col gap-3 rounded-[22px] bg-white p-5 shadow-[0_10px_30px_rgba(10,31,23,0.10)] lg:-mt-24 lg:flex-row lg:items-end lg:justify-between lg:gap-8 lg:rounded-[26px] lg:p-7">
            <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:gap-6">
              <div className="flex items-end justify-between gap-3">
                <div className="-mt-12 lg:-mt-16">
                  <OrgLogo src={mediaUrl(org.logo)} name={org.name} />
                </div>
                {org.verified && (
                  <span className="lg:hidden">
                    <VerifiedBadge />
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-3 lg:gap-2">
                <div className="flex flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                    <h1 className="font-titre text-[26px] font-semibold leading-tight lg:text-[34px]">{org.name}</h1>
                    {org.verified && (
                      <span className="hidden lg:inline-flex">
                        <VerifiedBadge />
                      </span>
                    )}
                  </div>
                  {org.sector && <p className="text-sm font-medium text-vert-profond lg:text-[15px]">{org.sector}</p>}
                </div>
                {(org.tagline || org.description) && (
                  <p className="text-[15px] leading-relaxed text-ardoise lg:max-w-xl lg:text-base">{org.tagline || org.description}</p>
                )}
                {org.opening_hours && <OpenNow hours={org.opening_hours} />}
              </div>
            </div>

            <nav aria-label="Contacter l'entreprise" className="hidden shrink-0 flex-wrap justify-end gap-2.5 lg:flex lg:max-w-[430px]">
              {org.whatsapp && (
                <WhatsAppButton href={whatsappLink(org.whatsapp)} className="h-12 rounded-xl">
                  WhatsApp
                </WhatsAppButton>
              )}
              {org.phone && (
                <DesktopAction href={telLink(org.phone)} path={ACTION_PATHS.call}>
                  Appeler
                </DesktopAction>
              )}
              <DesktopAction href={`/${org.slug}/contact.vcf`} path={ACTION_PATHS.contact} download>
                Enregistrer le contact
              </DesktopAction>
              {website ? (
                <DesktopAction href={website} path={ACTION_PATHS.web} external>
                  Site web
                </DesktopAction>
              ) : (
                org.email && (
                  <DesktopAction href={mailtoLink(org.email)} path={ACTION_PATHS.mail}>
                    E-mail
                  </DesktopAction>
                )
              )}
            </nav>
          </div>
        </div>
      </header>

      <div className="lg:mx-auto lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-4 lg:px-2 lg:pb-8">
      <div className="min-w-0">
      <nav aria-label="Contacter l'entreprise" className="grid grid-cols-4 gap-2 px-4 pt-3.5 lg:hidden">
        {org.whatsapp && <QuickAction href={whatsappLink(org.whatsapp)} label="WhatsApp" path={ACTION_PATHS.whatsapp} tone="wa" external />}
        {org.phone && <QuickAction href={telLink(org.phone)} label="Appeler" path={ACTION_PATHS.call} />}
        {website ? (
          <QuickAction href={website} label="Site web" path={ACTION_PATHS.web} external />
        ) : (
          org.email && <QuickAction href={mailtoLink(org.email)} label="E-mail" path={ACTION_PATHS.mail} />
        )}
        {directions && <QuickAction href={directions} label="Itinéraire" path={ACTION_PATHS.map} external />}
      </nav>
      <div className="px-4 pt-2.5 lg:hidden">
        <OutlineLink href={`/${org.slug}/contact.vcf`} download>
          <Stroke path={ACTION_PATHS.contact} />
          Enregistrer dans mes contacts
        </OutlineLink>
      </div>

      {(org.about || (org.key_figures && org.key_figures.length > 0)) && (
        <Section id="presentation" title="Qui sommes-nous">
          {org.key_figures && org.key_figures.length > 0 && (
            <dl className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {org.key_figures.map((f) => (
                <div key={f.label} className="flex flex-col-reverse rounded-2xl bg-white p-4">
                  <dt className="text-[13px] leading-snug text-ardoise">{f.label}</dt>
                  <dd className="font-titre text-2xl font-semibold text-vert-profond">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {org.about && <p className="whitespace-pre-line rounded-2xl bg-white p-4 text-[15px] leading-relaxed text-encre">{org.about}</p>}
        </Section>
      )}

      {services.length > 0 && (
        <Section id="services" title="Nos services">
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {services.map((s) => (
              <li key={s.id} className="flex gap-3.5 rounded-[18px] bg-white p-4">
                <ServiceIcon name={s.icon && isIconName(s.icon) ? s.icon : 'wrench'} />
                <div className="flex min-w-0 grow flex-col gap-1.5">
                  <h3 className="break-words text-base font-semibold">{s.title}</h3>
                  {s.description && <p className="text-sm leading-relaxed text-ardoise">{s.description}</p>}
                  {s.price_label && <p className="text-sm font-semibold text-vert-profond">{s.price_label}</p>}
                  {org.whatsapp && (
                    <SoftLink href={whatsappLink(org.whatsapp, quoteMessage(org.name, s.title))} target="_blank" rel="noopener noreferrer" className="mt-0.5 self-start">
                      Demander un devis
                    </SoftLink>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {products.length > 0 && (
        <Section id="produits" title="Nos produits">
          <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => {
              const image = mediaUrl(p.image)
              const price = productPrice(p.price, p.price_label)
              return (
                <li key={p.id} className="overflow-hidden rounded-[18px] bg-white">
                  {image && (
                    <div className="relative aspect-square bg-white">
                      <Image src={image} alt={p.name} fill sizes="(min-width: 1024px) 250px, (min-width: 640px) 360px, 100vw" className="object-contain" />
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5 p-4">
                    <h3 className="break-words text-base font-semibold">{p.name}</h3>
                    {price && <p className="font-titre text-lg font-semibold text-vert-profond">{price}</p>}
                    {p.description && <p className="text-sm leading-relaxed text-ardoise">{p.description}</p>}
                    {org.whatsapp && (
                      <SoftLink
                        href={whatsappLink(org.whatsapp, `Bonjour ${org.name}, je suis intéressé par : ${p.name}.`)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 self-start"
                      >
                        Demander ce produit
                      </SoftLink>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </Section>
      )}

      {projects.length > 0 && (
        <Section
          id="realisations"
          title="Nos réalisations"
          action={
            <Link href={`/${org.slug}/realisations`} className="flex min-h-11 items-center text-sm font-semibold text-vert">
              Tout voir
            </Link>
          }
        >
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {projects.slice(0, 6).map((p) => (
              <li key={p.id}>
                <ProjectCard slug={org.slug} project={p} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {team.length > 0 && (
        <Section id="equipe" title="Notre équipe">
          <div className="flex flex-col gap-3.5">
            {teamGroups.map((group) => (
              <div key={group.name ?? '-'} className="flex flex-col gap-1.5">
                {group.name && <h3 className="text-xs font-semibold uppercase tracking-wider text-ardoise">{group.name}</h3>}
                <ul className="flex flex-col gap-1.5 lg:grid lg:grid-cols-2 lg:gap-2.5">
                  {group.members.map((m) => {
                    const index = memberIndex++
                    const name = `${m.first_name} ${m.last_name}`.trim()
                    const body = (
                      <>
                        <MemberAvatar photo={mediaUrl(m.photo)} name={name} index={index} />
                        <span className="flex min-w-0 grow flex-col">
                          <span className="break-words text-[15px] font-semibold">{name}</span>
                          {m.job_title && <span className="text-[13px] text-ardoise">{m.job_title}</span>}
                        </span>
                      </>
                    )
                    return (
                      <li key={m.slug}>
                        {m.has_own_page ? (
                          <Link href={`/${org.slug}/${m.slug}`} className="flex min-h-[62px] items-center gap-3 rounded-2xl bg-white px-3 py-2.5">
                            {body}
                            <Stroke path={ACTION_PATHS.next} className="h-[18px] w-[18px] text-ardoise" width={2} />
                          </Link>
                        ) : (
                          <div className="flex min-h-[62px] items-center gap-3 rounded-2xl bg-white px-3 py-2.5">{body}</div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      )}
      </div>

      <aside className="min-w-0">
      {quote && (
        <section aria-labelledby="devis-titre" className="hidden px-4 pt-8 lg:block">
          <div className="flex flex-col gap-3.5 rounded-[22px] border border-bordure bg-white p-6">
            <h2 id="devis-titre" className="font-titre text-xl font-semibold">
              Demander un devis
            </h2>
            <p className="text-sm leading-relaxed text-ardoise">
              Décrivez votre besoin sur WhatsApp : votre message arrive directement chez {org.name}.
            </p>
            <a
              href={quote}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 items-center justify-center rounded-xl bg-vert px-4 text-[15px] font-semibold text-white hover:bg-vert-profond"
            >
              Demander un devis
            </a>
            {org.phone && (
              <a href={telLink(org.phone)} className="flex min-h-11 items-center justify-center text-sm font-semibold text-vert-profond">
                Ou appeler le {formatPhone(org.phone)}
              </a>
            )}
          </div>
        </section>
      )}
      <Section id="infos" title="Infos pratiques">
        <dl className="flex flex-col gap-3.5 rounded-[18px] bg-white p-4 text-sm">
          {(org.address || org.city) && (
            <div>
              <dt className="font-semibold">Adresse</dt>
              <dd className="text-ardoise">{[org.address, org.city].filter(Boolean).join(', ')}</dd>
              {directions && (
                <dd>
                  <a href={directions} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-vert">
                    <Stroke path={ACTION_PATHS.map} className="h-[18px] w-[18px]" /> Voir l&apos;itinéraire
                  </a>
                </dd>
              )}
            </div>
          )}
          {org.service_area && (
            <div>
              <dt className="font-semibold">Zone d&apos;intervention</dt>
              <dd className="text-ardoise">{org.service_area}</dd>
            </div>
          )}
          {lines.length > 0 && (
            <div>
              <dt className="font-semibold">Horaires</dt>
              {lines.map((l) => (
                <dd key={l} className="text-ardoise">
                  {l}
                </dd>
              ))}
            </div>
          )}
          {phones.length > 0 && (
            <div>
              <dt className="font-semibold">Téléphone</dt>
              {phones.map((p) => (
                <dd key={p}>
                  <a href={telLink(p)} className="inline-flex min-h-11 items-center text-encre underline-offset-2 hover:underline">
                    {formatPhone(p)}
                  </a>
                </dd>
              ))}
            </div>
          )}
          {org.email && (
            <div>
              <dt className="font-semibold">E-mail</dt>
              <dd>
                <a href={mailtoLink(org.email)} className="inline-flex min-h-11 items-center break-all text-encre underline-offset-2 hover:underline">
                  {org.email}
                </a>
              </dd>
            </div>
          )}
          {website && (
            <div>
              <dt className="font-semibold">Site web</dt>
              <dd>
                <a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-encre underline-offset-2 hover:underline">
                  {displayHost(website)}
                </a>
              </dd>
            </div>
          )}
        </dl>
      </Section>
      </aside>
      </div>

      <PublicFooter />

      {(org.whatsapp || quote) && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-bordure bg-neige/95 lg:hidden">
          <div className="mx-auto flex max-w-3xl gap-2.5 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
            {org.whatsapp && (
              <WhatsAppButton href={whatsappLink(org.whatsapp)} className="flex-1">
                WhatsApp
              </WhatsAppButton>
            )}
            {quote && (
              <a href={quote} target="_blank" rel="noopener noreferrer" className="flex h-13 flex-1 items-center justify-center rounded-2xl bg-vert px-4 text-[15px] font-semibold text-white hover:bg-vert-profond">
                Demander un devis
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
