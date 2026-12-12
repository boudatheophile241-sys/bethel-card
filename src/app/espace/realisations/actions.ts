'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { FormState } from '@/app/espace/contenu/form-kit'
import { projectSchema } from '@/lib/content/schemas'
import {
  contentChanged,
  databaseMessage,
  formValues,
  getEntitlements,
  nextPosition,
  requireEditor,
  uploadImage,
} from '@/lib/content/server'
import { fieldErrors } from '@/lib/validation/schemas'

const KEYS = ['title', 'description', 'category', 'service_id', 'location', 'completed_on', 'publication_status'] as const

export async function saveProject(_prev: FormState, formData: FormData): Promise<FormState> {
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId

  const id = z.union([z.literal(''), z.uuid()]).safeParse(formData.get('id') ?? '')
  if (!id.success) return { message: 'Requête invalide.' }
  const parsed = projectSchema.safeParse(formValues(formData, KEYS))
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }

  const removeIds = formData.getAll('remove_media').filter((v): v is string => typeof v === 'string' && z.uuid().safeParse(v).success)
  const files = formData.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0)

  // Nombre de photos : vérifié avant l'envoi pour ne rien traiter inutilement
  // (la base revérifie à l'insertion).
  let existing: { media_id: string; position: number }[] = []
  if (id.data) {
    const { data } = await supabase
      .from('project_media')
      .select('media_id, position')
      .eq('project_id', id.data)
      .eq('organization_id', orgId)
      .order('position')
    existing = (data ?? []) as typeof existing
  }
  const kept = existing.filter((m) => !removeIds.includes(m.media_id))
  const limit = (await getEntitlements(supabase, orgId)).limit('max_project_photos')
  if (limit !== null && kept.length + files.length > limit) {
    return { errors: { photos: `Votre offre permet ${limit} photos par réalisation : retirez-en ou choisissez-en moins.` } }
  }

  // 1. La réalisation.
  let projectId = id.data
  if (projectId) {
    const { error } = await supabase.from('projects').update(parsed.data).eq('id', projectId).eq('organization_id', orgId).select('id').single()
    if (error) return { message: databaseMessage(error) }
  } else {
    const { data, error } = await supabase
      .from('projects')
      .insert({ ...parsed.data, organization_id: orgId, position: await nextPosition(supabase, 'projects', orgId) })
      .select('id')
      .single()
    if (error || !data) return { message: databaseMessage(error) }
    projectId = data.id as string
  }

  // 2. Photos retirées, puis photos ajoutées (traitées une à une).
  if (removeIds.length > 0) {
    await supabase.from('project_media').delete().eq('project_id', projectId).eq('organization_id', orgId).in('media_id', removeIds)
  }
  let position = (kept.at(-1)?.position ?? -1) + 1
  const photoIds = kept.map((m) => m.media_id)
  for (const file of files) {
    const image = await uploadImage(supabase, orgId, file, 'photo', parsed.data.title)
    if (!image) continue
    if ('error' in image) return { errors: { photos: `${file.name} : ${image.error}` } }
    const { error } = await supabase
      .from('project_media')
      .insert({ project_id: projectId, media_id: image.id, organization_id: orgId, position })
    if (error) return { message: databaseMessage(error) }
    photoIds.push(image.id)
    position += 1
  }

  // 3. Photo de couverture : la première photo.
  await supabase.from('projects').update({ cover_media_id: photoIds[0] ?? null }).eq('id', projectId).eq('organization_id', orgId)

  contentChanged(orgId)
  redirect('/espace/realisations?message=enregistre')
}
