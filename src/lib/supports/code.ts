// Codes des supports (ADR 0006, 0015) : 6 signes parmi 31, sans 0/O ni 1/I/L.
// Même règle que private.valid_support_code dans la base.

export const SUPPORT_CODE_PATTERN = /^[2-9A-HJKMNP-Z]{6}$/

/** Code saisi ou lu dans une adresse : majuscules, sans espace ni tiret ; null s'il est invalide. */
export function normalizeSupportCode(raw: string): string | null {
  let value: string
  try {
    value = decodeURIComponent(raw)
  } catch {
    return null
  }
  const code = value.toUpperCase().replace(/[\s-]/g, '')
  return SUPPORT_CODE_PATTERN.test(code) ? code : null
}

/** Affichage lisible : « K7M-Q2X ». */
export function formatSupportCode(code: string): string {
  return `${code.slice(0, 3)}-${code.slice(3)}`
}

/** Chemin permanent d'un support ; la puce NFC reçoit en plus « ?n=1 » (ADR 0006). */
export function supportPath(code: string, nfc = false): string {
  return `/c/${code}${nfc ? '?n=1' : ''}`
}
