import type { ReactNode } from 'react'

// Icônes au trait et bouton WhatsApp : sans dépendance serveur, utilisables
// aussi dans les composants client (formulaire de devis).

export const ACTION_PATHS = {
  whatsapp: 'M20 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20l1.2-4.2A8.5 8.5 0 1 1 20 11.5z',
  call: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
  web: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18',
  map: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21zM12 7.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  back: 'M15 6l-6 6 6 6',
  next: 'M9 6l6 6-6 6',
  check: 'M5 12l5 5L20 7',
  contact: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0M19 8v6M16 11h6',
} as const

export function Stroke({ path, className = 'h-5 w-5', width = 1.75 }: { path: string; className?: string; width?: number }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  )
}

export function WhatsAppButton({ href, children, className = '' }: { href: string; children: ReactNode; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`flex h-13 items-center justify-center gap-2 rounded-2xl bg-whatsapp px-4 font-semibold text-whatsapp-texte ${className}`}
    >
      <Stroke path={ACTION_PATHS.whatsapp} className="h-5 w-5" width={2} />
      {children}
    </a>
  )
}
