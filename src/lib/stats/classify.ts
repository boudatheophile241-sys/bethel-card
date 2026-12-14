// Mesure d'audience sans suivi (étape 5c). Fonctions pures, testées.

export const CLIENT_EVENTS = [
  'page_view',
  'click_whatsapp',
  'click_call',
  'click_email',
  'click_website',
  'vcard_download',
  'share',
  'quote_form_open',
] as const
export type ClientEvent = (typeof CLIENT_EVENTS)[number]

/**
 * Robots, aperçus de liens (WhatsApp, Facebook, Telegram, X, LinkedIn,
 * Slack…), navigateurs sans écran et outils en ligne de commande : jamais
 * comptés. Un agent vide ou très court est traité comme un robot.
 */
const BOT =
  /bot\b|bot\/|crawl|spider|slurp|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp|telegram|twitter|linkedin|slack|discord|embedly|pinterest|skypeuripreview|vkshare|preview|headless|lighthouse|pagespeed|gtmetrix|curl\/|wget|python|httpclient|okhttp|axios|node-fetch|undici|go-http|java\/|libwww|postman|insomnia/i

export function isBot(userAgent: string | null): boolean {
  return !userAgent || userAgent.length < 20 || BOT.test(userAgent)
}

export function deviceClass(userAgent: string): 'mobile' | 'tablet' | 'desktop' {
  if (/ipad|tablet|kindle|silk|playbook|android(?!.*mobile)/i.test(userAgent)) return 'tablet'
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(userAgent)) return 'mobile'
  return 'desktop'
}

/** Interaction représentée par un lien de la page (null : non mesuré). */
export function linkEvent(href: string, origin: string): { event: ClientEvent; target: string } | null {
  let url: URL
  try {
    url = new URL(href, origin)
  } catch {
    return null
  }
  if (url.protocol === 'tel:') return { event: 'click_call', target: 'call' }
  if (url.protocol === 'mailto:') return { event: 'click_email', target: 'email' }
  if (url.hostname === 'wa.me' || url.hostname === 'api.whatsapp.com') return { event: 'click_whatsapp', target: 'whatsapp' }
  if (url.origin === origin) {
    if (url.pathname.endsWith('/contact.vcf')) return { event: 'vcard_download', target: 'vcard' }
    if (/^\/[^/]+\/devis$/.test(url.pathname)) return { event: 'quote_form_open', target: 'quote' }
    return null
  }
  if (url.protocol === 'https:') return { event: 'click_website', target: url.hostname.slice(0, 80) }
  return null
}
