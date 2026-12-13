// Adresse publique d'une organisation : bethelcard.com/{slug}.
// Les mêmes règles sont appliquées par la base (contrainte + slugs réservés) ;
// ici, elles servent à guider l'utilisateur avant l'envoi.

export const SLUG_PATTERN = /^[a-z0-9](-?[a-z0-9])*$/
export const SLUG_MIN = 3
export const SLUG_MAX = 40

// Copie indicative de la table reserved_slugs (la base fait foi).
export const RESERVED_SLUGS = new Set([
  'c', 'activer', 'espace', 'admin', 'api', 'auth', 'connexion', 'inscription', 'bienvenue',
  'invitation', 'verifier-email', 'mot-de-passe-oublie', 'reinitialiser-mot-de-passe', 'tarifs',
  'fonctionnalites', 'entreprises', 'supports', 'boutique', 'contact', 'aide', 'mentions-legales',
  'confidentialite', 'cgu', 'cgv', 'blog', 'presse', 'carrieres', 'bethel', 'bethel-digital',
  'bethelcard', 'bethel-card', 'support', 'help', 'www', 'app', 'static', 'assets', 'images',
  'fonts', 'media', 'manifest', 'well-known', 'notifications', 'parametres', 'demandes',
  'statistiques', 'studio', 'apercu', 'realisations', 'equipe', 'abonnement', 'paiement', 'facture',
  'factures', 'commandes', 'root', 'administrateur', 'moderation', 'securite', 'status', 'statut',
])

/** Propose une adresse à partir du nom : minuscules, sans accents, tirets simples. */
export function slugify(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '')
}

export type SlugProblem = 'too_short' | 'too_long' | 'format' | 'reserved'

export function slugProblem(slug: string): SlugProblem | null {
  if (slug.length < SLUG_MIN) return 'too_short'
  if (slug.length > SLUG_MAX) return 'too_long'
  if (!SLUG_PATTERN.test(slug)) return 'format'
  if (RESERVED_SLUGS.has(slug)) return 'reserved'
  return null
}

export const SLUG_MESSAGES: Record<SlugProblem, string> = {
  too_short: `L'adresse doit compter au moins ${SLUG_MIN} caractères.`,
  too_long: `L'adresse ne peut pas dépasser ${SLUG_MAX} caractères.`,
  format: 'Utilisez seulement des lettres minuscules, des chiffres et des tirets simples.',
  reserved: 'Cette adresse est réservée. Choisissez-en une autre.',
}
