'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { FormState } from '@/app/espace/contenu/form-kit'
import { serviceSchema } from '@/lib/content/schemas'
import { contentChanged, databaseMessage, formValues, nextPosition, requireEditor, uploadImage } from '@/lib/content/server'
import { fieldErrors } from '@/lib/validation/schemas'

const KEYS = ['title', 'description', 'icon', 'price_label', 'responsible_profile_id', 'publication_status'] as const

export async function saveService(_prev: FormState, formData: FormData): Promise<FormState> {
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId

  const id = z.union([z.literal(''), z.uuid()]).safeParse(formData.get('id') ?? '')
  if (!id.success) return { message: 'Requête invalide.' }
  const parsed = serviceSchema.safeParse(formValues(formData, KEYS))
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }

  const image = await uploadImage(supabase, orgId, formData.get('image'), 'photo', parsed.data.title)
  if (image && 'error' in image) return { errors: { image: image.error } }

  const values: Record<string, unknown> = { ...parsed.data }
  if (image) values.media_id = image.id
  else if (formData.get('remove_image') === 'on') values.media_id = null

  const { error } = id.data
    ? await supabase.from('services').update(values).eq('id', id.data).eq('organization_id', orgId).select('id').single()
    : await supabase
        .from('services')
        .insert({ ...values, organization_id: orgId, position: await nextPosition(supabase, 'services', orgId) })
        .select('id')
        .single()
  if (error) return { message: databaseMessage(error) }

  contentChanged(orgId)
  redirect('/espace/services?message=enregistre')
}
