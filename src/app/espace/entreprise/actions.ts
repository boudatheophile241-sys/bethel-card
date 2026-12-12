'use server'

import type { FormState } from '@/app/espace/contenu/form-kit'
import { organizationInfoSchema, parseKeyFigures, parseOpeningHours } from '@/lib/content/schemas'
import { contentChanged, databaseMessage, formValues, requireEditor, uploadImage } from '@/lib/content/server'
import { fieldErrors } from '@/lib/validation/schemas'

const KEYS = [
  'name', 'sector', 'tagline', 'description', 'about', 'whatsapp', 'phone', 'extra_phone_1', 'extra_phone_2',
  'email', 'website_url', 'address', 'city', 'service_area', 'directions_url',
] as const

export async function saveOrganization(_prev: FormState, formData: FormData): Promise<FormState> {
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId

  const parsed = organizationInfoSchema.safeParse(formValues(formData, KEYS))
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const hours = parseOpeningHours(formData)
  if (hours.error) return { errors: { hours: hours.error } }
  const figures = parseKeyFigures(formData)
  if (!figures.success) {
    return { errors: { figures: 'Chiffres clés : renseignez la valeur et le libellé de chaque ligne (20 et 40 caractères au maximum).' } }
  }

  const logo = await uploadImage(supabase, orgId, formData.get('logo'), 'logo', `Logo ${parsed.data.name}`)
  if (logo && 'error' in logo) return { errors: { logo: logo.error } }
  const cover = await uploadImage(supabase, orgId, formData.get('cover'), 'cover', parsed.data.name)
  if (cover && 'error' in cover) return { errors: { cover: cover.error } }

  const { extra_phone_1, extra_phone_2, ...info } = parsed.data
  const values: Record<string, unknown> = {
    ...info,
    extra_phones: [extra_phone_1, extra_phone_2].filter((p): p is string => Boolean(p)),
    opening_hours: hours.value,
    key_figures: figures.data,
  }
  if (logo) values.logo_media_id = logo.id
  else if (formData.get('remove_logo') === 'on') values.logo_media_id = null
  if (cover) values.cover_media_id = cover.id
  else if (formData.get('remove_cover') === 'on') values.cover_media_id = null

  const { error } = await supabase.from('organizations').update(values).eq('id', orgId).select('id').single()
  if (error) return { message: databaseMessage(error) }

  contentChanged(orgId)
  return { saved: true }
}
