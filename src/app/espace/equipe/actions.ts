'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { FormState } from '@/app/espace/contenu/form-kit'
import { departmentSchema, profileSchema } from '@/lib/content/schemas'
import { contentChanged, databaseMessage, formValues, nextPosition, requireEditor, uploadImage } from '@/lib/content/server'
import { fieldErrors } from '@/lib/validation/schemas'

const PROFILE_KEYS = [
  'first_name', 'last_name', 'slug', 'job_title', 'department_id', 'phone', 'whatsapp', 'email', 'bio',
  'has_own_page', 'receives_leads', 'publication_status',
] as const

export async function saveProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId

  const id = z.union([z.literal(''), z.uuid()]).safeParse(formData.get('id') ?? '')
  if (!id.success) return { message: 'Requête invalide.' }
  const parsed = profileSchema.safeParse(formValues(formData, PROFILE_KEYS))
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }

  const fullName = `${parsed.data.first_name} ${parsed.data.last_name}`
  const photo = await uploadImage(supabase, orgId, formData.get('photo'), 'portrait', fullName)
  if (photo && 'error' in photo) return { errors: { photo: photo.error } }

  const values: Record<string, unknown> = { ...parsed.data }
  if (photo) values.photo_media_id = photo.id
  else if (formData.get('remove_photo') === 'on') values.photo_media_id = null

  const { error } = id.data
    ? await supabase.from('member_profiles').update(values).eq('id', id.data).eq('organization_id', orgId).select('id').single()
    : await supabase
        .from('member_profiles')
        .insert({ ...values, organization_id: orgId, position: await nextPosition(supabase, 'member_profiles', orgId) })
        .select('id')
        .single()
  if (error) {
    if (error.code === '23505') return { errors: { slug: 'Cette adresse est déjà utilisée par une autre fiche.' } }
    return { message: databaseMessage(error) }
  }

  contentChanged(orgId)
  redirect('/espace/equipe?message=enregistre')
}

// ------------------------------------------------------------- départements
export async function addDepartment(formData: FormData) {
  const { membership, supabase } = await requireEditor()
  const parsed = departmentSchema.safeParse({ name: formData.get('name') ?? '' })
  if (!parsed.success) redirect('/espace/equipe?erreur=departement')
  const { error } = await supabase.from('departments').insert({
    organization_id: membership.organizationId,
    name: parsed.data.name,
    position: await nextPosition(supabase, 'departments', membership.organizationId),
  })
  if (error) redirect(`/espace/equipe?erreur=${error.code === '23505' ? 'departement-existe' : 'echec'}`)
  contentChanged(membership.organizationId)
  redirect('/espace/equipe?message=departement')
}

/** Suppression réelle : les fiches du département restent, sans département. */
export async function deleteDepartment(formData: FormData) {
  const { membership, supabase } = await requireEditor()
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect('/espace/equipe?erreur=echec')
  const { error } = await supabase
    .from('departments')
    .delete()
    .eq('id', id.data)
    .eq('organization_id', membership.organizationId)
  if (error) redirect('/espace/equipe?erreur=echec')
  contentChanged(membership.organizationId)
  redirect('/espace/equipe?message=departement-supprime')
}
