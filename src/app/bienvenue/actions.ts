'use server'

import { redirect } from 'next/navigation'
import { requireUser } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { createOrganizationSchema, fieldErrors } from '@/lib/validation/schemas'

export type CreateOrganizationState = {
  errors?: Record<string, string>
  message?: string
  values?: Record<string, string>
}

const KEYS = ['name', 'slug', 'kind', 'sector', 'whatsapp'] as const

// Création de l'organisation : validation Zod ici, puis la fonction SQL
// create_organization (propriétaire, essai, journal) revérifie tout côté base.
export async function createOrganization(
  _prev: CreateOrganizationState,
  formData: FormData,
): Promise<CreateOrganizationState> {
  await requireUser()

  const values = Object.fromEntries(
    KEYS.map((k) => [k, typeof formData.get(k) === 'string' ? (formData.get(k) as string) : '']),
  ) as Record<(typeof KEYS)[number], string>

  const parsed = createOrganizationSchema.safeParse(values)
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values }

  const supabase = await createClient()
  const { error } = await supabase.rpc('create_organization', {
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
    p_kind: parsed.data.kind,
    p_sector: parsed.data.sector,
    p_whatsapp: parsed.data.whatsapp,
  })

  if (error) {
    if (error.code === '23505') {
      return { errors: { slug: 'Cette adresse est déjà prise. Choisissez-en une autre.' }, values }
    }
    if (error.message.includes('slug_reserved')) {
      return { errors: { slug: 'Cette adresse est réservée. Choisissez-en une autre.' }, values }
    }
    if (error.message.includes('too_many_organizations')) {
      return { message: 'Vous avez atteint le nombre maximal d’organisations pour un compte.', values }
    }
    return { message: "L'organisation n'a pas pu être créée. Vérifiez les informations et réessayez.", values }
  }

  redirect('/espace')
}
