import { z } from 'zod'

// Réglages des données (ADR 0023) : schémas et messages partagés.

export const RETENTION_MONTHS = [6, 12, 24] as const

export const retentionSchema = z.object({
  months: z.coerce.number().refine((v) => (RETENTION_MONTHS as readonly number[]).includes(v), { message: 'Choisissez une durée.' }),
})

export const deletionSchema = z.object({
  confirm: z.string().trim().min(1, 'Recopiez le nom de votre entreprise.').max(120, 'Nom trop long.'),
})

export function accountErrorMessage(message: string): string {
  if (message.includes('name_mismatch')) return 'Le nom ne correspond pas à celui de votre entreprise.'
  if (message.includes('already_requested')) return 'La suppression est déjà demandée.'
  if (message.includes('forbidden')) return 'Cette action est réservée au propriétaire du compte.'
  if (message.includes('not_found')) return 'Aucune suppression en cours.'
  return 'L’enregistrement a échoué. Réessayez.'
}
