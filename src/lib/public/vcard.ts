// vCard 3.0 (RFC 2426) : lu par les contacts d'iPhone et d'Android.
// Fonction pure : échappement, pliage des lignes à 75 octets, fins de ligne CRLF.

export type VCardInput = {
  /** Personne : prénom et nom. Entreprise seule : laisser vide. */
  firstName?: string | null
  lastName?: string | null
  organization: string
  title?: string | null
  phones?: { number: string; type: 'work' | 'cell' }[]
  email?: string | null
  url?: string | null
  address?: string | null
  city?: string | null
  note?: string | null
}

function escape(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
}

/** Plie une ligne à 75 octets UTF-8 sans couper un caractère. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  const parts: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    const limit = parts.length === 0 ? 75 : 74 // la suite commence par une espace
    if (size + bytes > limit) {
      parts.push(current)
      current = ''
      size = 0
    }
    current += char
    size += bytes
  }
  parts.push(current)
  return parts.join('\r\n ')
}

export function buildVCard(input: VCardInput): string {
  const first = input.firstName?.trim() ?? ''
  const last = input.lastName?.trim() ?? ''
  const isPerson = Boolean(first || last)
  const fullName = isPerson ? `${first} ${last}`.trim() : input.organization

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:${escape(isPerson ? last : input.organization)};${escape(isPerson ? first : '')};;;`,
    `FN:${escape(fullName)}`,
    `ORG:${escape(input.organization)}`,
  ]
  if (!isPerson) lines.push('X-ABShowAs:COMPANY')
  if (input.title) lines.push(`TITLE:${escape(input.title)}`)
  const seen = new Set<string>()
  for (const phone of input.phones ?? []) {
    if (seen.has(phone.number)) continue
    seen.add(phone.number)
    lines.push(`TEL;TYPE=${phone.type === 'cell' ? 'CELL' : 'WORK'},VOICE:${phone.number}`)
  }
  if (input.email) lines.push(`EMAIL;TYPE=INTERNET,WORK:${escape(input.email)}`)
  if (input.url) lines.push(`URL:${escape(input.url)}`)
  if (input.address || input.city) {
    lines.push(`ADR;TYPE=WORK:;;${escape(input.address ?? '')};${escape(input.city ?? '')};;;Burkina Faso`)
  }
  if (input.note) lines.push(`NOTE:${escape(input.note)}`)
  lines.push('END:VCARD')
  return lines.map(fold).join('\r\n') + '\r\n'
}

/** Nom de fichier ASCII sûr pour l'en-tête Content-Disposition. */
export function vcardFilename(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${base || 'contact'}.vcf`
}

/** Réponse HTTP d'une fiche contact (jamais indexée). */
export function vcardResponse(card: string, name: string) {
  return new Response(card, {
    headers: {
      'Content-Type': 'text/vcard; charset=utf-8',
      'Content-Disposition': `attachment; filename="${vcardFilename(name)}"`,
      'Cache-Control': 'public, max-age=0, s-maxage=300',
      'X-Robots-Tag': 'noindex',
    },
  })
}
