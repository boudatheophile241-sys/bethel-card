import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@/components/ui'

// Administration Bethel Digital : entreprises et offres (étape 6a),
// lots de supports (étape 3b). La suite de la console arrive en 6b et 6c.
export const metadata: Metadata = { title: 'Administration', robots: { index: false, follow: false } }

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="bg-nuit text-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <span className="flex items-center gap-3">
            <span className="rounded-lg bg-white px-2 py-1">
              <Logo />
            </span>
            <span className="text-sm font-semibold text-menthe">Administration Bethel Digital</span>
          </span>
          <Link href="/espace" className="flex min-h-11 items-center text-sm font-semibold text-white/80 hover:text-white">
            Mon espace
          </Link>
        </div>
        <nav aria-label="Console" className="mx-auto flex max-w-3xl gap-1 overflow-x-auto px-4">
          {[
            ['/admin/entreprises', 'Entreprises'],
            ['/admin/supports', 'Supports'],
            ['/admin/moderation', 'Modération'],
            ['/admin/verifications', 'Vérifications'],
          ].map(([href, label]) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center whitespace-nowrap px-3 text-sm font-semibold text-white/80 hover:text-white">
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  )
}
