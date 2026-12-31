import Image from 'next/image'
import Link from 'next/link'
import { isIconName } from '@/components/icons'
import { OpenNow, ShareButton, VideoFacade } from '@/components/public/client'
import {
  ACTION_PATHS,
  CoverArt,
  DesktopAction,
  MemberAvatar,
  OrgLogo,
  OutlineLink,
  ProjectCard,
  QuickAction,
  Section,
  ServiceIcon,
  SoftLink,
  Stroke,
  VerifiedBadge,
  WhatsAppButton,
} from '@/components/public/parts'
import { downloadName, fileSize, productPrice } from '@/lib/content/format'
import { hoursLines } from '@/lib/public/hours'
import { displayHost, formatPhone, mailtoLink, quoteMessage, safeHttps, telLink, whatsappLink } from '@/lib/public/links'
import { mediaUrl, siteUrl, type PublicMember, type PublicPage } from '@/lib/public/page-data'
import type { Block } from '@/lib/studio/schema'
import { parseVideo, youtubeEmbed } from '@/lib/studio/video'

// Un composant par bloc du Studio (studio-v1 § 3). La page publique et
// l'aperçu du Studio (étape 4b) utilisent les mêmes composants.

export type FullData = Extract<PublicPage, { state: 'full' }>
type Of<T extends Block['type']> = Extract<Block, { type: T }>
type Props<T extends Block['type']> = { block: Of<T>; page: FullData }

/**
 * Cible des boutons « Demander un devis » : le formulaire quand l'entreprise
 * reçoit des demandes (étape 5a), sinon un message WhatsApp prérempli (Q 25).
 */
export function quoteTarget(page: FullData, service?: { id: string; title: string }): { href: string; external: boolean } | null {
  const { org } = page
  if (page.accepts_leads) return { href: `/${org.slug}/devis${service?.id ? `?service=${service.id}` : ''}`, external: false }
  if (!org.whatsapp) return null
  return { href: whatsappLink(org.whatsapp, quoteMessage(org.name, service?.title)), external: true }
}

const external = (on: boolean) => (on ? { target: '_blank', rel: 'noopener noreferrer' } : {})

// --------------------------------------------------------- en-tête (fixe)
export function HeaderBlock({ block, page }: Props<'header'>) {
  const { org } = page
  const cover = mediaUrl(org.cover)
  const website = safeHttps(org.website_url)
  const place = org.city ?? org.service_area
  return (
    <header>
      <div className="relative h-44 bg-nuit sm:h-56 lg:h-72">
        {cover ? <Image src={cover} alt="" fill priority sizes="100vw" className="object-cover" /> : <CoverArt />}
        <div className="absolute inset-x-3.5 top-3.5 flex items-start justify-between gap-2 lg:inset-x-6 lg:top-5">
          {place ? <span className="rounded-full bg-nuit/80 px-2.5 py-1.5 text-xs font-semibold text-white">{place}</span> : <span />}
          <ShareButton title={org.name} url={siteUrl(`/${org.slug}`)} />
        </div>
      </div>
      <div className="lg:mx-auto lg:max-w-6xl lg:px-2">
        <div className="entree relative mx-4 -mt-14 flex flex-col gap-3 rounded-3xl bg-carte p-5 shadow-[0_10px_30px_rgba(10,31,23,0.10)] lg:-mt-24 lg:flex-row lg:items-end lg:justify-between lg:gap-8 lg:rounded-3xl lg:p-7">
          <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:items-start lg:gap-6">
            <div className="flex items-end justify-between gap-3">
              <div className="entree-logo -mt-12 lg:-mt-16">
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
              {block.settings.showOpenStatus && org.opening_hours && <OpenNow hours={org.opening_hours} />}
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
  )
}

// ------------------------------------------------- barre d'actions (fixe)
export function ActionsBlock({ page }: Props<'actions'>) {
  const { org } = page
  const website = safeHttps(org.website_url)
  const directions = safeHttps(org.directions_url)
  return (
    <>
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
    </>
  )
}

/** Barre collante en bas de l'écran sur téléphone (WhatsApp et devis). */
export function StickyBar({ page, withQuote }: { page: FullData; withQuote: boolean }) {
  const { org } = page
  const quote = withQuote ? quoteTarget(page) : null
  if (!org.whatsapp && !quote) return null
  return (
    <div className="entree-barre fixed inset-x-0 bottom-0 z-10 border-t border-bordure bg-neige/95 lg:hidden">
      <div className="mx-auto flex max-w-3xl gap-2.5 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        {org.whatsapp && (
          <WhatsAppButton href={whatsappLink(org.whatsapp)} className="flex-1 text-[15px]">
            WhatsApp
          </WhatsAppButton>
        )}
        {quote && (
          <a href={quote.href} {...external(quote.external)} className="flex h-13 flex-1 items-center justify-center whitespace-nowrap rounded-2xl bg-vert px-2 text-[15px] font-semibold text-white hover:bg-vert-profond">
            Demander un devis
          </a>
        )}
      </div>
    </div>
  )
}

// ------------------------------------------------------------ présentation
export function AboutBlock({ block, page }: Props<'about'>) {
  const { org } = page
  const figures = org.key_figures ?? []
  if (!org.about && figures.length === 0) return null
  return (
    <Section id={block.id} title={block.title ?? 'Qui sommes-nous'} intro={block.intro}>
      {figures.length > 0 && (
        <dl className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {figures.map((f) => (
            <div key={f.label} className="flex flex-col-reverse rounded-2xl bg-carte p-4">
              <dt className="text-[13px] leading-snug text-ardoise">{f.label}</dt>
              <dd className="font-titre text-2xl font-semibold text-vert-profond">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {org.about && <p className="whitespace-pre-line rounded-2xl bg-carte p-4 text-[15px] leading-relaxed text-encre">{org.about}</p>}
    </Section>
  )
}

// ---------------------------------------------------------------- services
export function ServicesBlock({ block, page }: Props<'services'>) {
  const { services } = page
  if (services.length === 0) return null
  return (
    <Section id={block.id} title={block.title ?? 'Nos services'} intro={block.intro}>
      <ul data-reveal="liste" className="grid gap-2.5 sm:grid-cols-2">
        {services.map((s) => {
          const quote = quoteTarget(page, s)
          return (
          <li key={s.id} className="flex gap-3.5 rounded-2xl bg-carte p-4">
            <ServiceIcon name={s.icon && isIconName(s.icon) ? s.icon : 'wrench'} />
            <div className="flex min-w-0 grow flex-col gap-1.5">
              <h3 className="break-words text-base font-semibold">{s.title}</h3>
              {s.description && <p className="text-sm leading-relaxed text-ardoise">{s.description}</p>}
              {block.settings.showPrice && s.price_label && <p className="text-sm font-semibold text-vert-profond">{s.price_label}</p>}
              {quote && (
                <SoftLink href={quote.href} {...external(quote.external)} className="mt-0.5 self-start">
                  Demander un devis
                </SoftLink>
              )}
            </div>
          </li>
          )
        })}
      </ul>
    </Section>
  )
}

// ---------------------------------------------------------------- produits
export function ProductsBlock({ block, page }: Props<'products'>) {
  const { org, products } = page
  if (products.length === 0) return null
  return (
    <Section id={block.id} title={block.title ?? 'Nos produits'} intro={block.intro}>
      <ul data-reveal="liste" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => {
          const image = mediaUrl(p.image)
          const price = block.settings.showPrice ? productPrice(p.price, p.price_label) : null
          return (
            <li key={p.id} className="overflow-hidden rounded-2xl bg-carte">
              {image && (
                <div className="relative aspect-square bg-carte">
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
  )
}

// ------------------------------------------------------------ réalisations
export function ProjectsBlock({ block, page }: Props<'projects'>) {
  const { org, projects } = page
  if (projects.length === 0) return null
  return (
    <Section
      id={block.id}
      title={block.title ?? 'Nos réalisations'}
      intro={block.intro}
      action={
        <Link href={`/${org.slug}/realisations`} className="flex min-h-11 items-center text-sm font-semibold text-vert-profond">
          Tout voir
        </Link>
      }
    >
      <ul data-reveal="liste" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {projects.slice(0, block.settings.count).map((p) => (
          <li key={p.id}>
            <ProjectCard slug={org.slug} project={p} />
          </li>
        ))}
      </ul>
    </Section>
  )
}

// ------------------------------------------------------------------ équipe
function groupTeam(team: PublicMember[], byDepartment: boolean) {
  if (!byDepartment) return [{ name: null, position: 0, members: team }]
  const groups = new Map<string, { name: string | null; position: number; members: PublicMember[] }>()
  for (const m of team) {
    const key = m.department ?? ''
    const group = groups.get(key) ?? { name: m.department, position: m.department_position ?? 9999, members: [] }
    group.members.push(m)
    groups.set(key, group)
  }
  return [...groups.values()].sort((a, b) => a.position - b.position)
}

export function TeamBlock({ block, page }: Props<'team'>) {
  const { org, team } = page
  if (team.length === 0) return null
  let memberIndex = 0
  return (
    <Section id={block.id} title={block.title ?? 'Notre équipe'} intro={block.intro}>
      <div className="flex flex-col gap-3.5">
        {groupTeam(team, block.settings.groupByDepartment).map((group) => (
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
                      <Link href={`/${org.slug}/${m.slug}`} className="flex min-h-[62px] items-center gap-3 rounded-2xl bg-carte px-3 py-2.5">
                        {body}
                        <Stroke path={ACTION_PATHS.next} className="h-[18px] w-[18px] text-ardoise" width={2} />
                      </Link>
                    ) : (
                      <div className="flex min-h-[62px] items-center gap-3 rounded-2xl bg-carte px-3 py-2.5">{body}</div>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  )
}

// -------------------------------------------------------- demande de devis
// Formulaire de devis (étape 5a) ou, s'il est fermé, message WhatsApp prérempli.
// Sur téléphone, la barre collante porte le bouton ; ce bloc s'affiche dans la
// colonne de contact.
export function QuoteBlock({ block, page }: Props<'quote'>) {
  const { org } = page
  const quote = quoteTarget(page)
  if (!quote) return null
  return (
    <section aria-labelledby={`${block.id}-titre`} className="hidden px-4 pt-[var(--section-gap,2rem)] lg:block">
      <div className="flex flex-col gap-3.5 rounded-3xl border border-bordure bg-carte p-6">
        <h2 id={`${block.id}-titre`} className="font-titre text-xl font-semibold">
          {block.title ?? 'Demander un devis'}
        </h2>
        <p className="text-sm leading-relaxed text-ardoise">
          {block.intro ??
            (quote.external
              ? `Décrivez votre besoin sur WhatsApp : votre message arrive directement chez ${org.name}.`
              : `Décrivez votre besoin en quelques lignes : ${org.name} vous répond sur WhatsApp.`)}
        </p>
        <a
          href={quote.href}
          {...external(quote.external)}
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
  )
}

// ---------------------------------------------------------- infos pratiques
export function PracticalInfoBlock({ block, page, id, className }: Props<'practical_info'> & { id?: string; className?: string }) {
  const { org } = page
  const website = safeHttps(org.website_url)
  const directions = safeHttps(org.directions_url)
  const phones = [org.phone, ...(org.extra_phones ?? [])].filter((p, i, all): p is string => !!p && all.indexOf(p) === i)
  const lines = hoursLines(org.opening_hours)
  return (
    <Section id={id ?? block.id} title={block.title ?? 'Infos pratiques'} intro={block.intro} className={className}>
      <dl className="flex flex-col gap-3.5 rounded-2xl bg-carte p-4 text-sm">
        {(org.address || org.city) && (
          <div>
            <dt className="font-semibold">Adresse</dt>
            <dd className="text-ardoise">{[org.address, org.city].filter(Boolean).join(', ')}</dd>
            {directions && (
              <dd>
                <a href={directions} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-semibold text-vert-profond">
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
  )
}

// ---------------------------------------------------------- réseaux sociaux
const NETWORK_LABELS: Record<Of<'social'>['settings']['accounts'][number]['network'], string> = {
  facebook: 'Facebook',
  linkedin: 'LinkedIn',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  x: 'X',
}

export function SocialBlock({ block }: Props<'social'>) {
  const accounts = block.settings.accounts.map((a) => ({ ...a, href: safeHttps(a.url) })).filter((a) => a.href)
  if (accounts.length === 0) return null
  return (
    <Section id={block.id} title={block.title ?? 'Suivez-nous'} intro={block.intro}>
      <ul className="flex flex-wrap gap-2">
        {accounts.map((a) => (
          <li key={`${a.network}-${a.href}`}>
            <a href={a.href!} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center rounded-xl bg-carte px-4 text-sm font-semibold text-encre">
              {NETWORK_LABELS[a.network]}
            </a>
          </li>
        ))}
      </ul>
    </Section>
  )
}

// ---------------------------------------------------------------- galerie
const RATIO_CLASS = { square: 'aspect-square', '4:3': 'aspect-[4/3]', '16:9': 'aspect-video' } as const

export function GalleryBlock({ block, page }: Props<'gallery'>) {
  const media = page.layout_media ?? {}
  const images = block.settings.images.flatMap((img) => {
    const m = media[img.mediaId]
    return m && m.mime === 'image/webp' ? [{ ...img, src: mediaUrl(m.path)!, alt: img.caption ?? m.alt ?? '' }] : []
  })
  if (images.length === 0) return null
  return (
    <Section id={block.id} title={block.title ?? 'En images'} intro={block.intro}>
      <ul data-reveal="liste" className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {images.map((img, i) => (
          <li key={`${img.mediaId}-${i}`}>
            <figure className="overflow-hidden rounded-2xl bg-carte">
              <div className={`relative ${RATIO_CLASS[block.settings.ratio]}`}>
                <Image src={img.src} alt={img.alt} fill sizes="(min-width: 1024px) 240px, 50vw" className="object-cover" />
              </div>
              {img.caption && <figcaption className="px-3 py-2 text-[13px] leading-snug text-ardoise">{img.caption}</figcaption>}
            </figure>
          </li>
        ))}
      </ul>
    </Section>
  )
}

// ------------------------------------------------------------------ vidéo
export function VideoBlock({ block }: Props<'video'>) {
  const video = parseVideo(block.settings.url)
  if (!video) return null
  const title = block.title ?? 'En vidéo'
  return (
    <Section id={block.id} title={title} intro={block.intro}>
      {video.provider === 'youtube' ? (
        <VideoFacade embed={youtubeEmbed(video.id)} title={title} />
      ) : (
        // Facebook n'a pas de lecteur sans traceur : la vidéo s'ouvre chez Facebook.
        <OutlineLink href={video.url} target="_blank" rel="noopener noreferrer">
          Voir la vidéo sur Facebook
        </OutlineLink>
      )}
    </Section>
  )
}

// -------------------------------------------------------------- documents
export function DocumentsBlock({ block, page }: Props<'documents'>) {
  const media = page.layout_media ?? {}
  const files = block.settings.files.flatMap((file) => {
    const m = media[file.mediaId]
    // « ?download=nom.pdf » : le stockage envoie le fichier en téléchargement.
    return m && m.mime === 'application/pdf' ? [{ ...file, href: `${mediaUrl(m.path)}?download=${downloadName(file.label, page.org.name)}`, size: m.size }] : []
  })
  if (files.length === 0) return null
  return (
    <Section id={block.id} title={block.title ?? 'Documents'} intro={block.intro}>
      <ul className="flex flex-col gap-2">
        {files.map((file) => (
          <li key={file.mediaId}>
            <a href={file.href} className="flex min-h-14 items-center gap-3 rounded-2xl bg-carte px-4 py-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brume text-vert-profond" aria-hidden>
                <Stroke path="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9 14l3 3 3-3" />
              </span>
              <span className="min-w-0 grow">
                <span className="block font-semibold text-encre">{file.label ?? 'Télécharger le document'}</span>
                <span className="block text-[13px] text-ardoise">PDF, {fileSize(file.size)}</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </Section>
  )
}

// -------------------------------------------------------- texte et bouton
export function TextButtonBlock({ block, page }: Props<'text_button'>) {
  const { org } = page
  const { text, buttonLabel, buttonAction, buttonUrl } = block.settings
  const href =
    buttonAction === 'quote'
      ? quoteTarget(page)?.href
      : buttonAction === 'whatsapp'
        ? org.whatsapp && whatsappLink(org.whatsapp, 'Bonjour, ')
        : buttonAction === 'call'
          ? org.phone && telLink(org.phone)
          : safeHttps(buttonUrl ?? null)
  const label =
    buttonLabel ?? { quote: 'Demander un devis', whatsapp: 'Écrire sur WhatsApp', call: 'Appeler', link: 'En savoir plus' }[buttonAction]
  if (!text && !href) return null
  const body = (
    <>
      {text && <p className="whitespace-pre-line text-[15px] leading-relaxed text-encre">{text}</p>}
      {href &&
        (buttonAction === 'quote' && page.accepts_leads ? (
          <Link href={href} className="flex h-13 items-center justify-center rounded-2xl bg-vert px-4 text-[15px] font-semibold text-white hover:bg-vert-profond">
            {label}
          </Link>
        ) : buttonAction === 'quote' || buttonAction === 'whatsapp' ? (
          <WhatsAppButton href={href}>{label}</WhatsAppButton>
        ) : (
          <OutlineLink href={href} {...(buttonAction === 'link' ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
            {buttonAction === 'call' && <Stroke path={ACTION_PATHS.call} />}
            {label}
          </OutlineLink>
        ))}
    </>
  )
  // Sans titre, le bloc est un simple encadré (pas de titre vide pour les lecteurs d'écran).
  if (!block.title) {
    return (
      <div id={block.id} className="scroll-mt-4 px-4 pt-[var(--section-gap,2rem)]">
        <div className="flex flex-col gap-3.5 rounded-2xl bg-carte p-4">
          {block.intro && <p className="text-[15px] leading-relaxed text-ardoise">{block.intro}</p>}
          {body}
        </div>
      </div>
    )
  }
  return (
    <Section id={block.id} title={block.title} intro={block.intro}>
      <div className="flex flex-col gap-3.5 rounded-2xl bg-carte p-4">{body}</div>
    </Section>
  )
}

// ------------------------------------------------------------- rendez-vous
export function BookingBlock({ block }: Props<'booking'>) {
  const href = safeHttps(block.settings.url ?? null)
  if (!href) return null
  return (
    <Section id={block.id} title={block.title ?? 'Prenez rendez-vous'} intro={block.intro}>
      <OutlineLink href={href} target="_blank" rel="noopener noreferrer">
        <Stroke path="M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM9 14l2 2 4-4" />
        {block.settings.buttonLabel ?? 'Réserver un créneau'}
      </OutlineLink>
      <p className="mt-2 text-[13px] text-ardoise">La réservation s’ouvre sur {displayHost(href)}.</p>
    </Section>
  )
}

// ------------------------------------------------------------- assemblage
/** Bloc du corps de page (hors en-tête), dans la colonne principale. */
export function BodyBlock({ block, page }: { block: Block; page: FullData }) {
  switch (block.type) {
    case 'actions':
      return <ActionsBlock block={block} page={page} />
    case 'about':
      return <AboutBlock block={block} page={page} />
    case 'services':
      return <ServicesBlock block={block} page={page} />
    case 'products':
      return <ProductsBlock block={block} page={page} />
    case 'projects':
      return <ProjectsBlock block={block} page={page} />
    case 'team':
      return <TeamBlock block={block} page={page} />
    case 'social':
      return <SocialBlock block={block} page={page} />
    case 'gallery':
      return <GalleryBlock block={block} page={page} />
    case 'video':
      return <VideoBlock block={block} page={page} />
    case 'documents':
      return <DocumentsBlock block={block} page={page} />
    case 'text_button':
      return <TextButtonBlock block={block} page={page} />
    case 'booking':
      return <BookingBlock block={block} page={page} />
    // Sur téléphone, les infos pratiques suivent l'ordre choisi ; sur
    // ordinateur, elles sont dans la colonne de contact (SideBlock).
    case 'practical_info':
      return <PracticalInfoBlock block={block} page={page} className="lg:hidden" />
    case 'header':
    case 'quote':
      return null
  }
}

/** Bloc de la colonne de contact, sur ordinateur. */
export function SideBlock({ block, page }: { block: Block; page: FullData }) {
  switch (block.type) {
    case 'quote':
      return <QuoteBlock block={block} page={page} />
    case 'practical_info':
      return <PracticalInfoBlock block={block} page={page} id={`${block.id}-cote`} className="hidden lg:block" />
    default:
      return null
  }
}
