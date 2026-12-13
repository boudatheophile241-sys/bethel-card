// Liens d'action des pages publiques. Seuls les schémas autorisés sont produits
// (CLAUDE.md § 3) : https, tel, mailto et wa.me. Fonctions pures, testées.

/** +22661014883 → https://wa.me/22661014883?text=… */
export function whatsappLink(e164: string, message?: string): string {
  const digits = e164.replace(/\D/g, '')
  const url = `https://wa.me/${digits}`
  return message ? `${url}?text=${encodeURIComponent(message)}` : url
}

export function telLink(e164: string): string {
  return `tel:${e164.replace(/[^\d+]/g, '')}`
}

export function mailtoLink(email: string): string {
  return `mailto:${email}`
}

/** Lien externe sûr : https seulement (la base le garantit déjà). */
export function safeHttps(url: string | null): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password ? parsed.toString() : null
  } catch {
    return null
  }
}

/** +22661014883 → « +226 61 01 48 83 » (numéros du Burkina) ; sinon inchangé. */
export function formatPhone(e164: string): string {
  const m = /^\+226(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164)
  return m ? `+226 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : e164
}

export function quoteMessage(orgName: string, subject?: string): string {
  return subject
    ? `Bonjour ${orgName}, je souhaite un devis pour : ${subject}.`
    : `Bonjour ${orgName}, je souhaite un devis.`
}

export function displayHost(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '')
  } catch {
    return url
  }
}
