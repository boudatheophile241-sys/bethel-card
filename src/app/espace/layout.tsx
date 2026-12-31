import type { Metadata } from 'next'
import { Suspense, type ReactNode } from 'react'
import { signOut } from '@/app/(auth)/actions'
import { Logo } from '@/components/ui'
import { EspaceNav, NavLinks } from './nav'

export const metadata: Metadata = { title: 'Mon espace', robots: { index: false } }

export default function EspaceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-bordure bg-white">
        <div className="mx-auto max-w-3xl px-4">
          <div className="flex h-14 items-center justify-between">
            <Logo />
            <form action={signOut}>
              <button type="submit" className="min-h-11 px-2 text-sm font-semibold text-ardoise hover:text-encre">
                Se déconnecter
              </button>
            </form>
          </div>
          <Suspense fallback={<NavLinks pathname={null} />}>
            <EspaceNav />
          </Suspense>
        </div>
      </header>
      <main className="entree mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  )
}
