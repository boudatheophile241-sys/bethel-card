'use client'

import { useState, useSyncExternalStore } from 'react'
import type { OpeningHours } from '@/lib/content/days'
import { openStatus } from '@/lib/public/hours'

// Seuls éléments interactifs des pages publiques : l'état « ouvert / fermé »
// (calculé dans le navigateur, pour que la page en cache reste juste) et le
// partage. Pas de traceur, pas de requête.

function subscribeMinute(callback: () => void) {
  const id = setInterval(callback, 30_000)
  return () => clearInterval(id)
}
const minuteNow = () => Math.floor(Date.now() / 60_000)
const noMinute = () => null

export function OpenNow({ hours }: { hours: OpeningHours }) {
  const minute = useSyncExternalStore(subscribeMinute, minuteNow, noMinute)
  if (minute === null) return <span className="block h-5" aria-hidden="true" />
  const status = openStatus(hours, new Date(minute * 60_000))
  if (!status) return null
  return (
    <span className={`flex items-center gap-2 text-sm font-semibold ${status.open ? 'text-vert-profond' : 'text-ardoise'}`}>
      <span className={`h-2 w-2 rounded-full ${status.open ? 'bg-vert' : 'bg-ardoise'}`} aria-hidden="true" />
      {status.label}
    </span>
  )
}

export function ShareButton({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false)

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title, url })
      } catch {
        // Partage annulé par le visiteur.
      }
      return
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      window.prompt('Copiez le lien de la page :', url)
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      aria-label={copied ? 'Lien copié' : 'Partager la page'}
      className="flex h-11 min-w-11 items-center justify-center gap-2 rounded-full bg-nuit/75 px-3 text-sm font-semibold text-white backdrop-blur-sm"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden="true">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" />
      </svg>
      {copied && <span role="status">Lien copié</span>}
    </button>
  )
}
