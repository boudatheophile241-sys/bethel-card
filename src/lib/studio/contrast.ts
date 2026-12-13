// Contraste WCAG 2.1 (studio-v1 § 1.6) : toute couleur choisie par un client
// doit rester lisible. Ratio 4,5:1 au moins pour le texte (niveau AA).

export const AA_TEXT = 4.5

const HEX = /^#[0-9a-f]{6}$/i

function channel(value: number): number {
  const c = value / 255
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string): number {
  if (!HEX.test(hex)) throw new Error(`Couleur invalide : ${hex}`)
  const n = Number.parseInt(hex.slice(1), 16)
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Texte blanc lisible sur cette couleur (boutons pleins). */
export function readableWithWhite(hex: string): boolean {
  return contrastRatio(hex, '#FFFFFF') >= AA_TEXT
}
