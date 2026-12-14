'use client'

import Script from 'next/script'
import { useActionState, useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react'
import { WhatsAppButton } from '@/components/public/stroke'
import { whatsappLink } from '@/lib/public/links'
import { submitLead, type LeadFormState } from './actions'

type Service = { id: string; title: string }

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

const initial: LeadFormState = {}

export function QuoteForm(props: { slug: string; orgName: string; services: Service[]; preselected?: string; via?: string; nfc?: boolean; siteKey: string }) {
  const { slug, orgName, services, preselected, via, nfc, siteKey } = props
  const [state, action, pending] = useActionState(submitLead.bind(null, slug), initial)
  const v = state.values ?? {}
  const e = state.errors ?? {}

  if (state.sent) return <Sent orgName={orgName} sent={state.sent} />

  return (
    <form action={action} className="mt-4 flex flex-col gap-4" noValidate>
      {via && <input type="hidden" name="via" value={via} />}
      {via && nfc && <input type="hidden" name="n" value="1" />}
      {state.message && (
        <p role="alert" className="rounded-xl bg-[#FDECEA] px-4 py-3 text-sm font-medium text-[#B42318]">
          {state.message}
        </p>
      )}
      <Input label="Votre nom" name="name" autoComplete="name" required maxLength={80} defaultValue={v.name} error={e.name} />
      <Input
        label="Votre numéro WhatsApp"
        name="whatsapp"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required
        defaultValue={v.whatsapp}
        error={e.whatsapp}
        hint="L’entreprise vous répondra sur ce numéro. Exemple : 70 11 22 33."
      />
      {services.length > 0 && (
        <Labelled label="Service concerné" name="service" error={e.service}>
          <select id="service" name="service" defaultValue={v.service ?? preselected ?? ''} className={`${box(e.service)} h-11 px-3`}>
            <option value="">Je ne sais pas / autre</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </Labelled>
      )}
      <Labelled label="Votre besoin" name="message" error={e.message} hint="1 000 caractères au plus.">
        <textarea
          id="message"
          name="message"
          rows={5}
          required
          maxLength={1000}
          defaultValue={v.message}
          aria-invalid={e.message ? true : undefined}
          aria-describedby={e.message ? 'message-erreur message-aide' : 'message-aide'}
          className={`${box(e.message)} px-3.5 py-2.5`}
        />
      </Labelled>
      <Input label="Localité (facultatif)" name="locality" autoComplete="address-level2" maxLength={80} defaultValue={v.locality} error={e.locality} />
      <Input label="E-mail (facultatif)" name="email" type="email" inputMode="email" autoComplete="email" defaultValue={v.email} error={e.email} />
      <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
        <input type="checkbox" name="consent" required className="mt-0.5 h-5 w-5 shrink-0 accent-vert" aria-describedby={e.consent ? 'consent-erreur' : undefined} />
        <span className="text-[15px] leading-snug text-encre">
          J’accepte que ma demande et mes coordonnées soient transmises à {orgName} pour qu’elle me réponde.
          <span className="mt-0.5 block text-[13px] text-ardoise">Elles ne sont pas utilisées à d’autres fins et sont effacées automatiquement au bout de 24 mois au plus.</span>
        </span>
      </label>
      {e.consent && (
        <p id="consent-erreur" className="-mt-3 text-[13px] font-medium text-erreur">
          {e.consent}
        </p>
      )}
      <Captcha siteKey={siteKey} resetKey={state} />
      <button
        type="submit"
        disabled={pending}
        className="flex h-13 items-center justify-center rounded-2xl bg-vert px-4 text-[15px] font-semibold text-white hover:bg-vert-profond disabled:opacity-60"
      >
        {pending ? 'Envoi…' : 'Envoyer ma demande'}
      </button>
      <p className="text-center text-[13px] text-ardoise">Protégé par Cloudflare Turnstile, sans cookie publicitaire.</p>
    </form>
  )
}

function Sent({ orgName, sent }: { orgName: string; sent: NonNullable<LeadFormState['sent']> }) {
  const text = sent.serviceTitle
    ? `Bonjour ${orgName}, je suis ${sent.name}. Je viens d’envoyer une demande de devis pour : ${sent.serviceTitle}.`
    : `Bonjour ${orgName}, je suis ${sent.name}. Je viens d’envoyer une demande de devis.`
  return (
    <div role="status" className="mt-4 flex flex-col gap-3.5 rounded-3xl bg-carte p-6">
      <h2 className="font-titre text-xl font-semibold">Demande envoyée</h2>
      <p className="text-[15px] leading-relaxed text-ardoise">{orgName} a bien reçu votre demande et vous répondra sur WhatsApp.</p>
      {sent.whatsapp && <WhatsAppButton href={whatsappLink(sent.whatsapp, text)}>Continuer sur WhatsApp</WhatsAppButton>}
    </div>
  )
}

// Rendu explicite : le jeton est à usage unique, on le renouvelle après chaque
// réponse du serveur. Le script Cloudflare n'est chargé que sur cette page.
function Captcha({ siteKey, resetKey }: { siteKey: string; resetKey: unknown }) {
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
        <p className="text-sm text-ardoise">La vérification anti-robot demande JavaScript. Sans JavaScript, contactez l’entreprise sur WhatsApp ou par téléphone.</p>
      </noscript>
    </>
  )
}

const box = (error?: string) =>
  `w-full rounded-xl border bg-carte text-[15px] text-encre outline-none focus:border-vert ${error ? 'border-erreur' : 'border-champ'}`

function Labelled({ label, name, error, hint, children }: { label: string; name: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={name} className="text-sm font-semibold text-encre">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${name}-aide`} className="text-[13px] text-ardoise">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-erreur`} className="text-[13px] font-medium text-erreur">
          {error}
        </p>
      )}
    </div>
  )
}

function Input({ label, name, error, hint, ...props }: ComponentProps<'input'> & { label: string; name: string; error?: string; hint?: string }) {
  const describedBy = [error ? `${name}-erreur` : null, hint ? `${name}-aide` : null].filter(Boolean).join(' ')
  return (
    <Labelled label={label} name={name} error={error} hint={hint}>
      <input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy || undefined}
        className={`${box(error)} h-11 px-3.5`}
        {...props}
      />
    </Labelled>
  )
}
