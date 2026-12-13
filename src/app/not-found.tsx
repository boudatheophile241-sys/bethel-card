import Link from 'next/link'
import { Logo } from '@/components/ui'

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo />
      <h1 className="font-titre text-2xl font-semibold">Page introuvable</h1>
      <p className="text-ardoise">Cette adresse ne correspond à aucune page. Vérifiez le lien ou le QR code.</p>
      <Link href="/" className="flex h-11 items-center font-semibold text-vert">
        Aller à l&apos;accueil
      </Link>
    </main>
  )
}
