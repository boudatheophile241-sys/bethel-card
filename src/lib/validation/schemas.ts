import { z } from 'zod'
import { SLUG_MESSAGES, slugProblem } from './slug'

// Schémas partagés : utilisés par les actions serveur (validation qui fait foi)
// et, si besoin, par les formulaires (aide à la saisie).

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Adresse e-mail trop longue.')
  .pipe(z.email('Adresse e-mail invalide.'))

// Mêmes règles que Supabase Auth (minimum 8, lettres et chiffres).
export const passwordSchema = z
  .string()
  .min(8, 'Le mot de passe doit compter au moins 8 caractères.')
  .max(72, 'Le mot de passe ne peut pas dépasser 72 caractères.')
  .regex(/[A-Za-z]/, 'Le mot de passe doit contenir au moins une lettre.')
  .regex(/[0-9]/, 'Le mot de passe doit contenir au moins un chiffre.')

const nameSchema = z.string().trim().min(1, 'Champ obligatoire.').max(80, '80 caractères au maximum.')

export const signUpSchema = z.object({
  firstName: nameSchema,
  lastName: nameSchema,
  email: emailSchema,
  password: passwordSchema,
})

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Saisissez votre mot de passe.'),
})

export const forgotPasswordSchema = z.object({ email: emailSchema })

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ['confirm'],
    message: 'Les deux mots de passe ne correspondent pas.',
  })

/**
 * Numéro WhatsApp burkinabè : 8 chiffres, avec ou sans l'indicatif +226.
 * Lancement au Burkina Faso uniquement (CLAUDE.md § 3) ; la base accepte tout format E.164.
 */
export const whatsappBfSchema = z
  .string()
  .transform((v) => v.replace(/[\s.\-()]/g, ''))
  .transform((v) => (v.startsWith('00226') ? `+${v.slice(2)}` : v))
  .transform((v) => (/^[0-9]{8}$/.test(v) ? `+226${v}` : v))
  .pipe(z.string().regex(/^\+226[0-9]{8}$/, 'Numéro WhatsApp invalide : 8 chiffres, par exemple 70 11 22 33.'))

export const SECTORS = [
  'Forage et eau',
  'Énergie solaire',
  'BTP et construction',
  'Hôtellerie et restauration',
  'Santé',
  'Commerce',
  'Cabinet et conseil',
  'Transport et logistique',
  'Éducation et formation',
  'Autre',
] as const

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Le nom doit compter au moins 2 caractères.').max(120, '120 caractères au maximum.'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .superRefine((slug, ctx) => {
      const problem = slugProblem(slug)
      if (problem) ctx.addIssue({ code: 'custom', message: SLUG_MESSAGES[problem] })
    }),
  kind: z.enum(['company', 'individual'], { message: 'Choisissez le type de structure.' }),
  sector: z.enum(SECTORS, { message: 'Choisissez un secteur.' }),
  whatsapp: whatsappBfSchema,
})

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>

/** Erreurs de champ lisibles, à renvoyer au formulaire. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form')
    out[key] ??= issue.message
  }
  return out
}
