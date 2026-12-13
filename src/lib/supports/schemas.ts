import { z } from 'zod'

// Validation partagée des formulaires de supports (la base revérifie tout).

export const supportFormSchema = z
  .object({
    label: z
      .string()
      .trim()
      .min(1, 'Donnez un nom à ce support, par exemple « Kakemono de l’accueil ».')
      .max(80, '80 caractères au plus.'),
    target_kind: z.enum(['organization_page', 'profile_page', 'projects'], { message: 'Choisissez une destination.' }),
    target_profile_id: z.union([z.literal(''), z.uuid()]),
  })
  .superRefine((value, ctx) => {
    if (value.target_kind === 'profile_page' && !value.target_profile_id) {
      ctx.addIssue({ code: 'custom', path: ['target_profile_id'], message: 'Choisissez un collaborateur.' })
    }
  })
  .transform((value) => ({
    label: value.label,
    target_kind: value.target_kind,
    target_profile_id: value.target_kind === 'profile_page' ? value.target_profile_id : null,
  }))
