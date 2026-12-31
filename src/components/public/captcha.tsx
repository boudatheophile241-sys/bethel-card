'use client'

import Script from 'next/script'
import { useEffect, useRef, useState } from 'react'

type Turnstile = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string
  reset: (id: string) => void
  remove: (id: string) => void
}
declare global {
  interface Window {
    turnstile?: Turnstile
  }
}

// Rendu explicite : le jeton est à usage unique, on le renouvelle après chaque
// réponse du serveur. Le script Cloudflare n'est chargé que sur
// les pages qui ont un formulaire public.
export function Captcha({ siteKey, resetKey }: { siteKey: string; resetKey: unknown }) {
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<string | null>(null)
  const [ready, setReady] = useState(() => typeof window !== 'undefined' && !!window.turnstile)

  useEffect(() => {
    if (!ready || !box.current || !window.turnstile || widget.current) return
    widget.current = window.turnstile.render(box.current, { sitekey: siteKey, language: 'fr', size: 'flexible' })
    return () => {
      if (widget.current) window.turnstile?.remove(widget.current)
      widget.current = null
    }
  }, [ready, siteKey])

  useEffect(() => {
    if (widget.current) window.turnstile?.reset(widget.current)
  }, [resetKey])

  return (
    <>
      <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setReady(true)} />
      <div ref={box} className="min-h-[65px]" />
      <noscript>
        <p className="text-sm text-ardoise">La vérification anti-robot demande JavaScript. Sans JavaScript, contactez l’entreprise ou Bethel Digital directement.</p>
      </noscript>
    </>
  )
}
