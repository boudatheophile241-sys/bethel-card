'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  ['/admin', 'Vue générale'],
  ['/admin/entreprises', 'Entreprises'],
  ['/admin/moderation', 'Modération'],
  ['/admin/verifications', 'Vérifications'],
  ['/admin/support', 'Mode support'],
  ['/admin/demandes', 'Volume de demandes'],
  ['/admin/statistiques', 'Statistiques'],
  ['/admin/supports', 'QR et cartes'],
  ['/admin/equipe', 'Équipe'],
  ['/admin/journal', 'Journal'],
] as const

export function StaffNav() {
  return <StaffNavLinks pathname={usePathname()} />
}

export function StaffNavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Console" className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4">
      {LINKS.map(([href, label]) => {
        // « /admin/support » ne doit pas s'allumer sur « /admin/supports ».
        const active = pathname === href || (href !== '/admin' && pathname?.startsWith(`${href}/`))
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center border-b-2 px-3 text-sm font-semibold whitespace-nowrap ${
              active ? 'border-menthe text-white' : 'border-transparent text-white/80 hover:text-white'
            }`}
          >
            {label}
          </Link>
        )
      })}
    </nav>
  )
}
