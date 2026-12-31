import type { Metadata, Viewport } from 'next'
import { DM_Sans, Inter, Merriweather, Poppins } from 'next/font/google'
import './globals.css'

// Polices auto-hébergées par next/font : aucune requête vers Google côté visiteur.
// Sans préchargement : en 3G, elles prenaient le débit au texte de la page, qui
// s'affiche d'abord avec une police du téléphone aux dimensions ajustées.
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap', preload: false })
const poppins = Poppins({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-poppins',
  display: 'swap',
  preload: false,
})

// Polices des thèmes du Studio (studio-v1 § 4) : jamais préchargées, le
// navigateur ne les télécharge que sur une page qui les utilise.
const merriweather = Merriweather({
  subsets: ['latin'],
  weight: ['700'],
  variable: '--font-merriweather',
  display: 'swap',
  preload: false,
})
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-dm-sans', display: 'swap', preload: false })

export const metadata: Metadata = {
  title: { default: 'Bethel Card', template: '%s · Bethel Card' },
  description:
    'Bethel Card présente votre entreprise et vous apporte des demandes de clients, mesurées. Une marque de Bethel Digital.',
}

export const viewport: Viewport = {
  themeColor: '#0A1F17',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${poppins.variable} ${merriweather.variable} ${dmSans.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}
