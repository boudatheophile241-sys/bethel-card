'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireOrgRole } from '@/lib/auth/guards'
import { randomUUID } from 'node:crypto'
import { contentChanged, databaseMessage, uploadImage } from '@/lib/content/server'
import { createClient } from '@/lib/supabase/server'
import { rightsError } from '@/lib/studio/rights'
import { SCHEMA_VERSION, pageDocumentSchema } from '@/lib/studio/schema'
import { loadStudio, studioMedia, studioRights, type StudioMedia } from '@/lib/studio/server'

// Écritures du Studio (étape 4b). Chaque action : rôle vérifié, document
// validé par le schéma, droits de l'offre contrôlés, puis fonction de la base
// (qui revérifie le rôle et applique le verrou optimiste).

export type StudioResult = { ok: true; revision: number; version?: number } | { ok: false; error: string; conflict?: boolean }

const CONFLICT = 'La page a été modifiée ailleurs (autre onglet ou autre administrateur). Rechargez pour voir la dernière version.'

function dbError(error: { code?: string; message: string }): StudioResult {
  if (error.message.includes('revision_conflict')) return { ok: false, error: CONFLICT, conflict: true }
  if (error.message.includes('not_in_plan')) return { ok: false, error: 'Cette fonction est incluse à partir de l’offre Business.' }
  if (error.code === '42501') return { ok: false, error: 'Seuls le propriétaire et les administrateurs modifient la page.' }
  return { ok: false, error: 'L’enregistrement a échoué. Vérifiez votre connexion et réessayez.' }
}

const revisionSchema = z.number().int().min(0)

export async function saveDraft(input: unknown, revision: number): Promise<StudioResult> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const rev = revisionSchema.safeParse(revision)
  const parsed = pageDocumentSchema.safeParse(input)
  if (!rev.success || !parsed.success) {
    return { ok: false, error: parsed.success ? 'Requête invalide.' : (parsed.error.issues[0]?.message ?? 'Page invalide.') }
  }

  const state = await loadStudio(membership)
  if (state.revision !== rev.data) return { ok: false, error: CONFLICT, conflict: true }
  const refused = rightsError(parsed.data, state.revision === 0 ? null : state.doc, state.rights)
  if (refused) return { ok: false, error: refused }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('save_page_draft', {
    p_org: membership.organizationId,
    p_revision: rev.data,
    p_schema_version: SCHEMA_VERSION,
    p_theme: parsed.data.theme,
    p_blocks: parsed.data.blocks,
  })
  if (error) return dbError(error)
  return { ok: true, revision: data as number }
}

export async function publishPage(revision: number): Promise<StudioResult> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const rev = revisionSchema.safeParse(revision)
  if (!rev.success) return { ok: false, error: 'Requête invalide.' }

  // On revalide le brouillon enregistré, tel qu'il sera publié.
  const state = await loadStudio(membership)
  if (state.revision === 0) return { ok: false, error: 'Rien à publier : modifiez d’abord la page.' }
  if (state.revision !== rev.data) return { ok: false, error: CONFLICT, conflict: true }
  if (state.recovered) return { ok: false, error: 'Le brouillon est illisible. Modifiez la page pour l’enregistrer de nouveau.' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('publish_page', { p_org: membership.organizationId, p_revision: rev.data })
  if (error) return dbError(error)
  contentChanged(membership.organizationId)
  revalidatePath('/espace/studio')
  return { ok: true, revision: rev.data, version: data as number }
}

export async function restoreVersion(versionId: string, revision: number): Promise<StudioResult> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const id = z.uuid().safeParse(versionId)
  const rev = revisionSchema.safeParse(revision)
  if (!id.success || !rev.success) return { ok: false, error: 'Requête invalide.' }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('restore_page_version', {
    p_org: membership.organizationId,
    p_version: id.data,
    p_revision: rev.data,
  })
  if (error) return dbError(error)
  revalidatePath('/espace/studio')
  return { ok: true, revision: data as number }
}

// ----------------------------------------------------------------- fichiers
// Photos de la Galerie et PDF du bloc Documents (Business et Enterprise).
// Le fichier est enregistré tout de suite ; il n'apparaît sur la page qu'une
// fois le bloc publié.

export type UploadResult = { ok: true; id: string; media: StudioMedia } | { ok: false; error: string }

const PDF_MAX = 10 * 1024 * 1024
const MEDIA_COLUMNS = 'id, path, mime_type, size_bytes, width, height, alt'

async function blocksAllowed(organizationId: string) {
  const supabase = await createClient()
  const rights = await studioRights(supabase, organizationId)
  return { supabase, allowed: rights.blocks === 'all' }
}

export async function uploadGalleryImage(formData: FormData): Promise<UploadResult> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const { supabase, allowed } = await blocksAllowed(membership.organizationId)
  if (!allowed) return { ok: false, error: 'La galerie est incluse à partir de l’offre Business.' }

  const result = await uploadImage(supabase, membership.organizationId, formData.get('fichier'), 'photo')
  if (!result) return { ok: false, error: 'Choisissez une image.' }
  if ('error' in result) return { ok: false, error: result.error }
  const { data } = await supabase.from('media').select(MEDIA_COLUMNS).eq('id', result.id).single()
  if (!data) return { ok: false, error: 'L’image n’a pas pu être enregistrée. Réessayez.' }
  const [id, media] = studioMedia(data)
  return { ok: true, id, media }
}

export async function uploadDocument(formData: FormData): Promise<UploadResult> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const org = membership.organizationId
  const { supabase, allowed } = await blocksAllowed(org)
  if (!allowed) return { ok: false, error: 'Le bloc Documents est inclus à partir de l’offre Business.' }

  const file = formData.get('fichier')
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'Choisissez un fichier PDF.' }
  if (file.size > PDF_MAX) return { ok: false, error: 'Fichier trop lourd : 10 Mo au plus.' }
  const data = Buffer.from(await file.arrayBuffer())
  // Type réel du fichier (signature « %PDF- »), pas l'extension ni le type annoncé.
  if (data.subarray(0, 5).toString('latin1') !== '%PDF-') return { ok: false, error: 'Ce fichier n’est pas un PDF.' }

  const path = `org/${org}/${randomUUID()}.pdf`
  const { error: storageError } = await supabase.storage
    .from('public-media')
    .upload(path, data, { contentType: 'application/pdf', cacheControl: '31536000', upsert: false })
  if (storageError) return { ok: false, error: 'Le fichier n’a pas pu être enregistré. Réessayez.' }

  const { data: row, error } = await supabase
    .from('media')
    .insert({ organization_id: org, path, kind: 'document', mime_type: 'application/pdf', size_bytes: data.length })
    .select(MEDIA_COLUMNS)
    .single()
  if (error || !row) {
    await supabase.storage.from('public-media').remove([path])
    return { ok: false, error: error ? databaseMessage(error) : 'Le fichier n’a pas pu être enregistré. Réessayez.' }
  }
  const [id, media] = studioMedia(row)
  return { ok: true, id, media }
}
