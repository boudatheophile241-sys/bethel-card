// Formats d'affichage (français, Burkina Faso).

const xof = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** « 1 200 000 FCFA » (espaces insécables : le prix ne se coupe pas). */
export function formatXof(amount: number): string {
  return `${xof.format(amount)} FCFA`
}

/** Prix d'un produit : mention facultative (« À partir de ») puis montant. */
export function productPrice(price: number | null, label: string | null): string | null {
  if (price === null) return label
  return label ? `${label} ${formatXof(price)}` : formatXof(price)
}

/** 1 536 → « 2 Ko » ; 2 621 440 → « 2,5 Mo ». */
export function fileSize(bytes: number): string {
  return bytes >= 1048576
    ? `${(bytes / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
    : `${Math.max(1, Math.round(bytes / 1024))} Ko`
}

/** Nom du fichier téléchargé, tiré du libellé : « Brochure 2027 » → « brochure-2027.pdf ». */
export function downloadName(label: string | undefined, fallback: string): string {
  const base = (label ?? fallback)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return `${base || 'document'}.pdf`
}
