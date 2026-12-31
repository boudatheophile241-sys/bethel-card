import { z } from 'zod'

// Confiance et modération (étape 6b, ADR 0021) : libellés et schémas partagés.
// La base revérifie tout (rôle, motif, contenu visé).

export const REPORT_CATEGORIES = [
  ['scam', 'Arnaque ou demande d’argent suspecte'],
  ['impersonation', 'Usurpation d’une entreprise ou d’une personne'],
  ['shocking', 'Contenu choquant ou illégal'],
  ['other', 'Autre problème'],
] as const
export const REPORT_LABELS: Record<string, string> = Object.fromEntries(REPORT_CATEGORIES)

export const FLAG_LABELS: Record<string, string> = {
  shortener: 'Lien raccourci (la vraie adresse est cachée)',
  blocked_domain: 'Site sur la liste noire',
  forbidden_scheme: 'Type de lien interdit',
  scam_phrase: 'Formule fréquente dans les arnaques',
  verified_name_changed: 'Nom changé après l’obtention du badge',
}
export const SOURCE_LABELS: Record<string, string> = {
  organization: 'Informations de l’entreprise',
  page: 'Page (Studio)',
  service: 'Service',
  product: 'Produit',
  project: 'Réalisation',
  profile: 'Fiche',
}

export const LEVELS = [
  ['warn', 'Avertir (rien n’est masqué)'],
  ['hide_content', 'Masquer un contenu'],
  ['suspend', 'Suspendre la page'],
  ['delete', 'Supprimer la page'],
] as const
export const LEVEL_LABELS: Record<string, string> = {
  warn: 'Avertissement',
  hide_content: 'Contenu masqué',
  suspend: 'Page suspendue',
  delete: 'Page supprimée',
}
export const VERIFICATION_LABELS: Record<string, string> = {
  none: 'Pas de badge',
  pending: 'Demande en cours d’examen',
  verified: 'Entreprise vérifiée',
  rejected: 'Demande refusée',
}
const BLOCK_LABELS: Record<string, string> = {
  actions: 'boutons de contact', about: 'présentation', services: 'services', products: 'produits', projects: 'réalisations',
  team: 'équipe', quote: 'devis', practical_info: 'infos pratiques', social: 'réseaux sociaux', gallery: 'galerie', documents: 'documents',
}
/** « Bloc de la page : gallery » (base) → « Bloc de la page : galerie ». */
export function targetLabel(label: string): string {
  return label.replace(/^(Bloc de la page : )(\w+)$/, (_, prefix: string, type: string) => prefix + (BLOCK_LABELS[type] ?? type))
}

export const reportSchema = z.object({
  category: z.enum(REPORT_CATEGORIES.map(([v]) => v) as [string, ...string[]], { message: 'Choisissez un motif.' }),
  message: z.string().trim().min(5, 'Expliquez le problème en quelques mots.').max(1000, '1 000 caractères au plus.'),
  contact: z.string().trim().max(200, '200 caractères au plus.'),
})

const reason = z.string().trim().min(5, 'Indiquez le motif (5 caractères au moins).').max(500, '500 caractères au plus.')
const optionalId = z.union([z.literal(''), z.uuid()]).transform((v) => v || null)

export const moderationSchema = z
  .object({
    org: z.uuid(),
    level: z.enum(LEVELS.map(([v]) => v) as [string, ...string[]], { message: 'Choisissez une mesure.' }),
    target: z.string().regex(/^$|^(service|product|project|profile|block|media):[\w-]{1,80}$/, 'Choisissez le contenu à masquer.'),
    reason,
    report: optionalId,
    flag: optionalId,
  })
  .refine((v) => v.level !== 'hide_content' || v.target !== '', { path: ['target'], message: 'Choisissez le contenu à masquer.' })

export const revertSchema = z.object({ action: z.uuid(), reason })
export const reviewSchema = z
  .object({ request: z.uuid(), decision: z.enum(['approve', 'reject']), reason: z.string().trim().max(500, '500 caractères au plus.') })
  .refine((v) => v.decision === 'approve' || v.reason.length >= 5, { path: ['reason'], message: 'Indiquez le motif du refus : le client le lira.' })
export const withdrawSchema = z.object({ org: z.uuid(), reason })
export const verificationSchema = z.object({
  rccm: z.string().trim().min(5, 'Indiquez le numéro RCCM.').max(60, '60 caractères au plus.'),
  ifu: z.string().trim().max(60, '60 caractères au plus.').refine((v) => v === '' || v.length >= 3, 'Numéro IFU trop court.'),
})

const ERRORS: [string, string][] = [
  ['already_applied', 'Cette mesure est déjà en vigueur.'],
  ['already_reverted', 'Cette mesure est déjà annulée.'],
  ['already_reviewed', 'Cette demande a déjà été traitée.'],
  ['already_verified', 'Votre entreprise a déjà le badge.'],
  ['already_pending', 'Une demande est déjà en cours d’examen.'],
  ['too_many_requests', 'Trop de demandes en 30 jours. Contactez Bethel Digital.'],
  ['not_active', 'Votre page est suspendue : la demande de badge n’est pas possible pour le moment.'],
  ['invalid_target', 'Ce contenu n’existe plus. Rechargez la page.'],
  ['forbidden', 'Votre rôle ne permet pas cette action.'],
  ['not_found', 'Introuvable ou déjà traité. Rechargez la page.'],
]
/** Message en français pour une erreur renvoyée par la base. */
export function moderationErrorMessage(message: string | undefined): string {
  return ERRORS.find(([code]) => message?.includes(code))?.[1] ?? 'L’opération n’a pas abouti. Réessayez.'
}
