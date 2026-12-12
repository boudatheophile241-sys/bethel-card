import type { Metadata, Viewport } from 'next'
import { Inter, Poppins } from 'next/font/google'
import './globals.css'

// Polices auto-hébergées par next/font : aucune requête vers Google côté visiteur.
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' })
const poppins = Poppins({
  subsets: ['latin'],
  weight: ['500', '600'],
  variable: '--font-poppins',
  display: 'swap',
})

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
    <html lang="fr" className={`${inter.variable} ${poppins.variable}`}>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  )
}
