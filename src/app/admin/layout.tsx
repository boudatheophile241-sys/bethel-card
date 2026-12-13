import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Logo } from '@/components/ui'

// Administration Bethel Digital. Étape 3b : création des lots de supports
// seulement ; la console complète arrive à l'étape 6.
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
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  )
}
