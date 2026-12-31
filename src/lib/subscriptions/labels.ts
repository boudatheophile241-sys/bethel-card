import { z } from 'zod'

// Activation manuelle des offres (étape 6a, ADR 0019). L'application ne
// reçoit aucun paiement : l'agent note ce que Bethel Digital a encaissé.

export const PLAN_NAMES: Record<string, string> = {
  minimal: 'Version minimale',
  starter: 'Starter',
  business: 'Business',
  enterprise: 'Enterprise',
}
export const PAID_PLANS = ['starter', 'business', 'enterprise'] as const

export const PERIOD_LABELS: Record<string, string> = { trial: 'Essai', monthly: 'Mensuel', annual: 'Annuel' }

export const METHODS = [
  ['orange_money', 'Orange Money'],
  ['moov_money', 'Moov Money'],
  ['bank_transfer', 'Virement'],
  ['cash', 'Espèces'],
  ['offered', 'Offert (geste commercial, pilote)'],
  ['other', 'Autre'],
] as const
export const METHOD_LABELS: Record<string, string> = Object.fromEntries(METHODS)

export const KIND_LABELS: Record<string, string> = {
  new: 'Nouvelle période',
  extension: 'Prolongation',
  upgrade: 'Montée en gamme',
}

export const SUBSCRIPTION_STATUS_LABELS: Record<string, string> = {
  trialing: 'Essai',
  active: 'Actif',
  past_due: 'Délai de grâce',
  expired: 'Expiré',
  canceled: 'Remplacé ou annulé',
}

export const quoteSchema = z.object({
  plan: z.enum(PAID_PLANS, { message: 'Choisissez une offre.' }),
  period: z.enum(['monthly', 'annual'], { message: 'Choisissez une période.' }),
  count: z.coerce.number({ message: 'Indiquez une durée.' }).int('Nombre entier.').min(1, 'Au moins 1.').max(36, '36 au plus.'),
})

export const grantSchema = quoteSchema.extend({
  method: z.enum(METHODS.map(([v]) => v) as [string, ...string[]], { message: 'Choisissez le moyen.' }),
  amount: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s  ]/g, ''))
    .pipe(z.union([z.literal(''), z.string().regex(/^\d{1,9}$/, 'Montant en FCFA, chiffres seulement.')])),
  reference: z.string().trim().max(80, '80 caractères au plus.'),
  note: z.string().trim().min(3, 'Indiquez le motif (3 caractères au moins).').max(500, '500 caractères au plus.'),
  // Situation affichée dans l'aperçu : la base refuse si elle a changé.
  expected_kind: z.enum(['new', 'extension', 'upgrade'], { message: 'Aperçu manquant : recommencez.' }),
  expected_start: z.iso.datetime({ offset: true, message: 'Aperçu manquant : recommencez.' }),
  expected_current: z.union([z.literal(''), z.uuid()]),
})

export const revokeSchema = z.object({
  grant: z.uuid(),
  reason: z.string().trim().min(3, 'Indiquez le motif de l’annulation.').max(500, '500 caractères au plus.'),
})

/** Message en français pour une erreur renvoyée par la base. */
export function subscriptionErrorMessage(message: string | undefined): string {
  if (!message) return 'L’opération n’a pas abouti. Réessayez.'
  if (message.includes('downgrade_at_term'))
    return 'Une offre moins chère s’applique à l’échéance : attendez la fin de la période payée.'
  if (message.includes('stale_preview')) return 'La situation a changé depuis l’aperçu (déjà enregistré ?). Rechargez la page.'
  if (message.includes('not_latest')) return 'Seule la dernière activation peut être annulée.'
  if (message.includes('already_revoked')) return 'Cette activation est déjà annulée.'
  if (message.includes('forbidden')) return 'Réservé aux rôles « opérations » et « super-administrateur ».'
  if (message.includes('not_found')) return 'Entreprise introuvable.'
  if (message.includes('invalid_plan')) return 'Offre invalide.'
  return 'L’opération n’a pas abouti. Réessayez.'
}
