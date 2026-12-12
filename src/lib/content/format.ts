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
