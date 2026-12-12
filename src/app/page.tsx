import Link from 'next/link'
import { Logo } from '@/components/ui'

// Accueil provisoire : la vitrine commerciale sera construite plus tard.
export default function Home() {
  return (
    <main className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-4">
        <Logo />
        <Link href="/connexion" className="min-h-11 content-center px-2 text-sm font-semibold text-vert-profond">
          Se connecter
        </Link>
      </header>
      <section className="flex flex-1 items-center bg-nuit text-white">
        <div className="mx-auto w-full max-w-5xl px-4 py-16">
          <p className="text-sm font-semibold text-menthe">Bethel Card, par Bethel Digital</p>
          <h1 className="mt-3 max-w-2xl font-titre text-3xl font-semibold leading-tight sm:text-5xl">
            Un QR code. Toute votre entreprise.
          </h1>
          <p className="mt-4 max-w-xl text-[17px] text-white/80">
            Bethel Card ne partage pas vos coordonnées. Il présente votre entreprise et vous apporte des demandes de
            clients, mesurées.
          </p>
          <Link
            href="/inscription"
            className="mt-8 inline-flex min-h-11 items-center rounded-xl bg-vert px-6 text-[15px] font-semibold text-white hover:bg-vert-profond"
          >
            Créer la page de mon entreprise
          </Link>
        </div>
      </section>
    </main>
  )
}
