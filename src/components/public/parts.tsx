import Image from 'next/image'
import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { Icon, type IconName } from '@/components/icons'
import { ACTION_PATHS, Stroke } from './stroke'
import { mediaUrl, type PublicProjectCard } from '@/lib/public/page-data'

// Briques des pages publiques (maquette « Page entreprise mobile »).
// Composants serveur : aucun JavaScript envoyé au navigateur.

export { ACTION_PATHS, Stroke, WhatsAppButton } from './stroke'

export function Section({
  id,
  title,
  intro,
  children,
  action,
  className,
}: {
  id: string
  title: string
  intro?: string
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <section id={id} aria-labelledby={`${id}-titre`} data-reveal className={`scroll-mt-4 px-4 pt-[var(--section-gap,2rem)] ${className ?? ''}`}>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={`${id}-titre`} className="font-titre text-xl font-semibold">
          {title}
        </h2>
        {action}
      </div>
      {intro && <p className="-mt-1 mb-3 text-[15px] leading-relaxed text-ardoise">{intro}</p>}
      {children}
    </section>
  )
}

export function QuickAction({ href, label, path, tone = 'ink', external }: { href: string; label: string; path: string; tone?: 'wa' | 'ink'; external?: boolean }) {
  return (
    <a
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className="flex min-h-11 flex-col items-center gap-1.5 rounded-2xl bg-carte px-1 py-3 text-xs font-semibold text-encre"
    >
      <span className={tone === 'wa' ? 'text-[#1A9A55]' : 'text-encre'}>
        <Stroke path={path} className="h-[22px] w-[22px]" width={2} />
      </span>
      {label}
    </a>
  )
}

/** Bouton secondaire de l'en-tête, version ordinateur. */
export function DesktopAction({ href, path, children, external, download }: { href: string; path: string; children: ReactNode; external?: boolean; download?: boolean }) {
  return (
    <a
      href={href}
      download={download || undefined}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className="flex h-12 items-center gap-2 rounded-xl border-[1.5px] border-champ bg-carte px-4 text-[15px] font-semibold text-encre hover:border-encre"
    >
      <Stroke path={path} className="h-[18px] w-[18px]" width={2} />
      {children}
    </a>
  )
}

/**
 * Bandeau de couverture quand l'entreprise n'a pas encore de photo : dégradé
 * aux couleurs de la marque et ondes (rappel du sans-contact). Ni image ni
 * script, aucun coût de chargement.
 */
export function CoverArt() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden bg-nuit bg-[radial-gradient(120%_110%_at_100%_0%,rgba(94,227,161,0.20),transparent_55%),radial-gradient(90%_100%_at_0%_100%,rgba(18,122,80,0.65),transparent_65%)]"
    >
      <svg viewBox="0 0 200 200" className="absolute -right-10 top-1/2 aspect-square h-[150%] -translate-y-1/2 text-menthe/25" fill="none" stroke="currentColor" strokeWidth="1.2">
        <circle cx="200" cy="100" r="36" className="onde" />
        <circle cx="200" cy="100" r="64" className="onde" />
        <circle cx="200" cy="100" r="92" className="onde" />
        <circle cx="200" cy="100" r="120" className="onde" />
        <circle cx="200" cy="100" r="148" className="onde" />
      </svg>
    </div>
  )
}


export function OutlineLink({ className = '', ...props }: ComponentProps<'a'>) {
  return (
    <a
      {...props}
      className={`flex h-12 items-center justify-center gap-2 rounded-2xl border-[1.5px] border-encre px-4 text-[15px] font-semibold text-encre ${className}`}
    />
  )
}

export function SoftLink({ className = '', ...props }: ComponentProps<'a'>) {
  return (
    <a
      {...props}
      className={`inline-flex h-11 items-center rounded-xl bg-doux px-3.5 text-sm font-semibold text-vert-profond ${className}`}
    />
  )
}

export function VerifiedBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DDEFE5] px-2.5 py-1 text-xs font-semibold text-[#0E5C3D]">
      <Stroke path={ACTION_PATHS.check} className="h-3 w-3" width={3} />
      Entreprise vérifiée
    </span>
  )
}

export function OrgLogo({ src, name, size = 'lg' }: { src: string | null; name: string; size?: 'lg' | 'sm' }) {
  const box = size === 'lg' ? 'h-[72px] w-[72px] rounded-2xl border-4' : 'h-11 w-11 rounded-xl border-2'
  if (src) {
    return (
      <span className={`relative block shrink-0 overflow-hidden border-white bg-white ${box}`}>
        <Image src={src} alt={`Logo de ${name}`} fill sizes={size === 'lg' ? '72px' : '44px'} className="object-contain" priority={size === 'lg'} />
      </span>
    )
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')
  return (
    <span className={`flex shrink-0 items-center justify-center border-white bg-vert font-titre font-semibold text-white ${box} ${size === 'lg' ? 'text-2xl' : 'text-sm'}`} aria-hidden="true">
      {initials}
    </span>
  )
}

const AVATAR_TONES = [
  'bg-brume text-vert-profond',
  'bg-[#EFEAFB] text-[#4B3A7A]',
  'bg-[#FFF4DF] text-[#8A4B00]',
  'bg-[#E8F1FB] text-[#1D4F86]',
  'bg-[#FDECEA] text-[#B42318]',
]

/** Photo de la fiche, sinon icône de personne (photos à venir). */
export function MemberAvatar({ photo, name, index, size = 'md' }: { photo: string | null; name: string; index: number; size?: 'md' | 'xl' }) {
  const box = size === 'xl' ? 'h-24 w-24 border-4 border-menthe' : 'h-11 w-11'
  if (photo) {
    return (
      <span className={`relative block shrink-0 overflow-hidden rounded-full ${box}`}>
        <Image src={photo} alt={size === 'xl' ? `Photo de ${name}` : ''} fill sizes={size === 'xl' ? '96px' : '44px'} className="object-cover" />
      </span>
    )
  }
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full ${AVATAR_TONES[index % AVATAR_TONES.length]} ${box}`} aria-hidden="true">
      <Icon name="user" className={size === 'xl' ? 'h-11 w-11' : 'h-5 w-5'} />
    </span>
  )
}

export function ServiceIcon({ name }: { name: IconName }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brume text-vert-profond">
      <Icon name={name} className="h-[22px] w-[22px]" />
    </span>
  )
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="-ml-1 inline-flex h-11 items-center gap-1 pr-3 font-semibold text-encre">
      <Stroke path={ACTION_PATHS.back} className="h-5 w-5" width={2} />
      {children}
    </Link>
  )
}

export function DemoNotice() {
  return (
    <p className="bg-[#FFF4DF] px-4 py-2 text-center text-xs font-medium text-[#8A4B00]">
      Page de démonstration : certaines informations sont provisoires.
    </p>
  )
}

/** « Signaler cette page » reste présent même sans la mention Bethel Card. */
export function PublicFooter({ branding = true, reportSlug }: { branding?: boolean; reportSlug?: string }) {
  if (!branding && !reportSlug) return <footer className="pb-6 pt-10" />
  return (
    <footer className="flex flex-col items-center gap-1 px-4 pb-6 pt-10 text-xs text-ardoise">
      {branding && (
        <Link href="/" className="flex min-h-8 items-center underline-offset-2 hover:underline">
          Page créée avec Bethel Card
        </Link>
      )}
      {reportSlug && (
        <Link href={`/${reportSlug}/signaler`} prefetch={false} rel="nofollow" className="flex min-h-11 items-center px-3 underline-offset-2 hover:underline">
          Signaler cette page
        </Link>
      )}
    </footer>
  )
}

export function PageSkeleton() {
  return (
    <div className="mx-auto max-w-3xl animate-pulse" aria-busy="true" aria-label="Chargement de la page">
      <div className="h-40 bg-nuit/80" />
      <div className="mx-4 -mt-14 h-44 rounded-3xl bg-carte" />
      <div className="mx-4 mt-4 grid grid-cols-4 gap-2">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-[68px] rounded-2xl bg-carte" />
        ))}
      </div>
    </div>
  )
}

export function ProjectCard({ slug, project }: { slug: string; project: PublicProjectCard }) {
  const cover = mediaUrl(project.cover)
  const meta = [project.location, project.completed_on?.slice(0, 4)].filter(Boolean).join(' · ')
  return (
    <Link href={`/${slug}/realisations/${project.id}`} className="block overflow-hidden rounded-2xl bg-carte">
      <div className="relative aspect-[4/3] bg-brume">
        {cover && <Image src={cover} alt="" fill sizes="(min-width: 640px) 240px, 50vw" className="object-cover" />}
        {project.category && (
          <span className="absolute bottom-2 left-2 rounded-full bg-carte px-2 py-0.5 text-[11px] font-semibold">{project.category}</span>
        )}
      </div>
      <div className="px-3 pb-3 pt-2.5">
        <p className="line-clamp-2 break-words text-sm font-semibold leading-snug">{project.title}</p>
        {meta && <p className="mt-0.5 text-xs text-ardoise">{meta}</p>}
      </div>
    </Link>
  )
}
