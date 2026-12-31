import Link from 'next/link'
import type { ReactNode } from 'react'
import { Alert, Logo } from '@/components/ui'
import { LEGAL_UPDATED_AT, missingCompanyInfo } from '@/lib/legal/company'

/** Page légale : texte simple, statique, lisible sans script. */
export function LegalPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-white text-encre">
      <header className="border-b border-bordure">
        <div className="mx-auto flex h-16 max-w-2xl items-center px-4">
          <Link href="/" aria-label="Bethel Card, accueil" className="flex min-h-11 items-center">
            <Logo />
          </Link>
        </div>
      </header>
      <main className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-10">
        <div className="flex flex-col gap-3">
          <h1 className="font-titre text-3xl font-semibold leading-tight">{title}</h1>
          <p className="text-lg leading-relaxed text-ardoise">{intro}</p>
          <p className="text-sm text-ardoise">Dernière mise à jour : {LEGAL_UPDATED_AT}</p>
          {missingCompanyInfo() ? (
            <Alert tone="info">Version provisoire : ce texte sera relu et complété avant l’ouverture du service aux clients.</Alert>
          ) : null}
        </div>
        {children}
        <nav aria-label="Informations légales" className="flex flex-wrap gap-x-5 border-t border-bordure pt-4 text-sm font-semibold text-vert-profond">
          <Link href="/mentions-legales" className="flex min-h-11 items-center">Mentions légales</Link>
          <Link href="/confidentialite" className="flex min-h-11 items-center">Confidentialité</Link>
          <Link href="/cgu" className="flex min-h-11 items-center">Conditions d’utilisation</Link>
        </nav>
      </main>
    </div>
  )
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3 text-base leading-relaxed [&_li]:ml-5 [&_li]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5">
      <h2 className="font-titre text-xl font-semibold">{title}</h2>
      {children}
    </section>
  )
}
