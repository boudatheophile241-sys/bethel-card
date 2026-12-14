import { z } from 'zod'
import { emailSchema, whatsappBfSchema } from '@/lib/validation/schemas'

// Formulaire public de demande de devis (étape 5a, décision du fondateur du
// 2026-12-14). Textes bruts uniquement : aucun HTML n'est interprété à
// l'affichage. La base revérifie les longueurs et le format du numéro.

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === '' ? undefined : v))
    .optional()

export const leadFormSchema = z.object({
  name: z.string().trim().min(2, 'Indiquez votre nom.').max(80, '80 caractères au plus.'),
  whatsapp: whatsappBfSchema,
  email: z
    .string()
    .trim()
    .transform((v) => (v === '' ? undefined : v))
    .pipe(emailSchema.optional())
    .optional(),
  locality: optionalText(80, '80 caractères au plus.'),
  service: z
    .string()
    .transform((v) => (v === '' ? undefined : v))
    .pipe(z.uuid('Service invalide.').optional())
    .optional(),
  message: z.string().trim().min(5, 'Décrivez votre besoin en quelques mots.').max(1000, '1 000 caractères au plus.'),
  consent: z.literal('on', { error: 'Cochez la case pour que votre demande puisse être transmise.' }),
  n: z.literal('1').optional().catch(undefined),
  via: z
    .string()
    .regex(/^[A-Za-z0-9]{4,12}$/)
    .optional()
    .catch(undefined),
})

export type LeadFormInput = z.infer<typeof leadFormSchema>
