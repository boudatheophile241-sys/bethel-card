import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { Logo } from '@/components/ui'
import { StaffNav, StaffNavLinks } from './nav'

// Console Bethel Digital (étape 6). Chaque page et chaque fonction de la base
// revérifie le rôle et la double authentification.
export const metadata: Metadata = { title: 'Administration', robots: { index: false, follow: false } }

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="bg-nuit text-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <span className="flex items-center gap-3">
            <span className="shrink-0 rounded-lg bg-white px-2 py-1 whitespace-nowrap">
              <Logo />
            </span>
            <span className="text-sm font-semibold text-menthe">Console<span className="hidden sm:inline"> Bethel Digital</span></span>
          </span>
          <Link href="/espace" className="flex min-h-11 items-center text-sm font-semibold text-white/80 hover:text-white">
            Mon espace
          </Link>
        </div>
        <Suspense fallback={<StaffNavLinks pathname={null} />}>
          <StaffNav />
        </Suspense>
      </header>
      <p className="border-b border-bordure bg-brume px-4 py-2 text-center text-[13px] text-vert-profond">Toutes les actions sont journalisées.</p>
      <main className="entree mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  )
}
