'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const LINKS = [
  { href: '/espace', label: 'Accueil' },
  { href: '/espace/demandes', label: 'Demandes' },
  { href: '/espace/statistiques', label: 'Statistiques' },
  { href: '/espace/studio', label: 'Studio' },
  { href: '/espace/entreprise', label: 'Entreprise' },
  { href: '/espace/services', label: 'Services' },
  { href: '/espace/produits', label: 'Produits' },
  { href: '/espace/equipe', label: 'Équipe' },
  { href: '/espace/realisations', label: 'Réalisations' },
  { href: '/espace/supports', label: 'Supports' },
  { href: '/espace/abonnement', label: 'Abonnement' },
  { href: '/espace/verification', label: 'Vérification' },
  { href: '/espace/assistance', label: 'Assistance' },
  { href: '/espace/parametres', label: 'Paramètres' },
] as const

/** Onglet actif lu dans l'adresse (rendu à la requête, sous Suspense). */
export function EspaceNav() {
  return <NavLinks pathname={usePathname()} />
}

/** Menu sans onglet actif : repli affiché avant que l'adresse soit connue. */
export function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav aria-label="Espace client" className="-mx-4 overflow-x-auto px-4">
      <ul className="flex gap-1">
        {LINKS.map((link) => {
          const active = pathname !== null && (link.href === '/espace' ? pathname === '/espace' : pathname.startsWith(link.href))
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap border-b-2 px-3 text-sm font-semibold ${
                  active ? 'border-vert text-vert-profond' : 'border-transparent text-ardoise hover:text-encre'
                }`}
              >
                {link.label}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
