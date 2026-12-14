'use client'

import { useEffect } from 'react'
import { linkEvent, type ClientEvent } from '@/lib/stats/classify'

// Mesure de la page publique (étape 5c), sans cookie, sans stockage et sans
// identifiant : un jeton aléatoire par chargement évite seulement de compter
// deux fois la même action. La consultation est envoyée une fois la page
// visible (pas pendant un préchargement). « via » et « n » (support et puce
// NFC, ajoutés par /c/{code}) sont lus puis retirés de l'adresse.

type Props = { slug: string; member?: string }
type Visit = { token: string; via: string | null; nfc: boolean; channel: 'qr' | 'nfc' | 'link' | 'direct'; referrerHost: string | null }

// Une visite par page et par chargement du document : un second montage du
// composant (mode strict de React, retour sur la page) reprend la même visite
// et donc le même jeton, que le serveur ne compte qu'une fois.
const visits = new Map<string, Visit>()

function currentVisit(key: string): Visit {
  const known = visits.get(key)
  if (known) return known
  const params = new URLSearchParams(location.search)
  const via = params.get('via')?.slice(0, 12) ?? null
  const nfc = params.get('n') === '1'
  let referrerHost: string | null = null
  try {
    const ref = document.referrer ? new URL(document.referrer) : null
    if (ref && ref.host !== location.host) referrerHost = ref.hostname
  } catch {
    referrerHost = null
  }
  const visit: Visit = { token: crypto.randomUUID(), via, nfc, channel: via ? (nfc ? 'nfc' : 'qr') : referrerHost ? 'link' : 'direct', referrerHost }
  visits.set(key, visit)
  return visit
}

export function Measure({ slug, member }: Props) {
  useEffect(() => {
    const { token, via, nfc, channel, referrerHost } = currentVisit(`${slug}/${member ?? ''}`)
    const params = new URLSearchParams(location.search)

    if (via || params.has('n')) {
      params.delete('via')
      params.delete('n')
      const rest = params.toString()
      history.replaceState(history.state, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`)
    }

    const send = (event: ClientEvent, target?: string) => {
      const body = JSON.stringify({ slug, member, event, channel, via, target, referrer: referrerHost, token })
      if (!navigator.sendBeacon?.('/api/stats', new Blob([body], { type: 'application/json' }))) {
        void fetch('/api/stats', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, keepalive: true }).catch(() => undefined)
      }
    }

    let viewed = false
    const view = () => {
      if (viewed || document.visibilityState !== 'visible') return
      viewed = true
      send('page_view')
    }
    view()
    document.addEventListener('visibilitychange', view)

    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest('a[href], button[data-stat]')
      if (!el) return
      if (el instanceof HTMLButtonElement) {
        const stat = el.dataset.stat
        if (stat === 'share') send('share', 'share')
        return
      }
      const link = el as HTMLAnchorElement
      const hit = linkEvent(link.getAttribute('href') ?? '', location.origin)
      if (!hit) return
      send(hit.event, hit.target)
      // Le formulaire de devis garde le support d'origine (« via ») pour
      // rattacher la demande au QR code ou à la carte qui l'a amenée.
      if (hit.event === 'quote_form_open' && via && !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey) {
        const url = new URL(link.href)
        url.searchParams.set('via', via)
        if (nfc) url.searchParams.set('n', '1')
        e.preventDefault()
        e.stopPropagation()
        location.assign(url.toString())
      }
    }
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('visibilitychange', view)
      document.removeEventListener('click', onClick, true)
    }
  }, [slug, member])

  return null
}
