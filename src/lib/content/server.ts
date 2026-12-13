import 'server-only'
import { randomUUID } from 'node:crypto'
import { revalidatePath, updateTag } from 'next/cache'
import { requireOrgRole, type Membership } from '@/lib/auth/guards'
import { publicEnv } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'
import { ImageError, processImage, type ImageVariant } from './images'

// Couche serveur du contenu (étape 2a). Chaque écriture :
//   1. vérifie le rôle (propriétaire ou administrateur) côté serveur ;
//   2. valide les données avec les schémas Zod partagés ;
//   3. écrit avec le client de l'utilisateur : la RLS et les contraintes de la
//      base (quotas, références, formats) restent la protection finale.
// La clé secrète n'est jamais utilisée ici.

export type Supabase = Awaited<ReturnType<typeof createClient>>

export const CONTENT_TABLES = ['services', 'products', 'projects', 'member_profiles'] as const
export type ContentTable = (typeof CONTENT_TABLES)[number]

export function isContentTable(value: string): value is ContentTable {
  return (CONTENT_TABLES as readonly string[]).includes(value)
}

/** Rôles autorisés à modifier le contenu (mêmes rôles que les politiques RLS). */
export async function requireEditor(): Promise<{ membership: Membership; supabase: Supabase }> {
  const membership = await requireOrgRole(['owner', 'admin'])
  return { membership, supabase: await createClient() }
}

export function publicMediaUrl(path: string): string {
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-media/${path}`
}

/** Après chaque écriture : l'espace client et la page publique (étape 2b). */
export function contentChanged(organizationId: string) {
  updateTag(`org:${organizationId}`)
  revalidatePath('/espace', 'layout')
}

export type UploadResult = { id: string } | { error: string } | null

/** Traite puis enregistre une image ; null si aucun fichier n'a été choisi. */
export async function uploadImage(
  supabase: Supabase,
  organizationId: string,
  file: FormDataEntryValue | null,
  variant: ImageVariant,
  alt: string | null = null,
): Promise<UploadResult> {
  if (!(file instanceof File) || file.size === 0) return null

  let processed
  try {
    processed = await processImage(Buffer.from(await file.arrayBuffer()), variant)
  } catch (error) {
    return { error: error instanceof ImageError ? error.message : 'Cette image n’a pas pu être traitée.' }
  }

  const path = `org/${organizationId}/${randomUUID()}.webp`
  const { error: storageError } = await supabase.storage
    .from('public-media')
    .upload(path, processed.data, { contentType: 'image/webp', cacheControl: '31536000', upsert: false })
  if (storageError) return { error: 'L’image n’a pas pu être enregistrée. Réessayez.' }

  const { data, error } = await supabase
    .from('media')
    .insert({
      organization_id: organizationId,
      path,
      mime_type: 'image/webp',
      size_bytes: processed.bytes,
      width: processed.width,
      height: processed.height,
      alt: alt?.slice(0, 200) ?? null,
    })
    .select('id')
    .single()
  if (error || !data) {
    await supabase.storage.from('public-media').remove([path])
    // Espace de stockage de l'offre plein : message explicite.
    return { error: error?.message.includes('quota_exceeded') ? databaseMessage(error) : 'L’image n’a pas pu être enregistrée. Réessayez.' }
  }
  return { id: data.id as string }
}

const QUOTA_LABELS: Record<string, string> = {
  max_services: 'services publiés',
  max_products: 'produits publiés',
  max_projects: 'réalisations publiées',
  max_profiles: 'fiches publiées',
  max_project_photos: 'photos par réalisation',
  storage_mb: 'espace de stockage des fichiers',
}

/** Traduit une erreur de la base en message compréhensible. */
export function databaseMessage(error: { code?: string; message: string } | null): string {
  if (!error) return 'L’enregistrement a échoué. Réessayez.'
  const quota = /quota_exceeded:(\w+)/.exec(error.message)
  if (quota) {
    const what = QUOTA_LABELS[quota[1]] ?? 'éléments'
    return `Limite de votre offre atteinte (${what}). Enregistrez en brouillon, dépubliez un autre élément ou passez à l’offre supérieure.`
  }
  if (error.code === '23505') return 'Cette valeur est déjà utilisée par un autre élément.'
  if (error.code === '23503') return 'Un élément choisi n’existe plus. Rechargez la page.'
  if (error.code === '42501') return 'Vous n’avez pas le droit de faire cette modification.'
  return 'L’enregistrement a échoué. Vérifiez les informations et réessayez.'
}

/** Limites de l'offre de l'organisation (null = illimité). */
export async function getEntitlements(supabase: Supabase, organizationId: string) {
  const { data } = await supabase.rpc('org_entitlements', { p_org: organizationId })
  const map = new Map<string, unknown>()
  for (const row of (data ?? []) as { key: string; value: unknown }[]) map.set(row.key, row.value)
  return {
    value(key: string): unknown {
      return map.get(key)
    },
    limit(key: string): number | null {
      const v = map.get(key)
      return typeof v === 'number' ? v : null
    },
  }
}

/** Adresses publiques d'un ensemble d'images (lecture soumise à la RLS). */
export async function mediaUrls(supabase: Supabase, ids: (string | null | undefined)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => Boolean(id)))]
  const map = new Map<string, string>()
  if (wanted.length === 0) return map
  const { data } = await supabase.from('media').select('id, path').in('id', wanted).is('deleted_at', null)
  for (const row of (data ?? []) as { id: string; path: string }[]) map.set(row.id, publicMediaUrl(row.path))
  return map
}

/** Position d'un nouvel élément : à la fin de la liste. */
export async function nextPosition(supabase: Supabase, table: ContentTable | 'departments', organizationId: string) {
  const { data } = await supabase
    .from(table)
    .select('position')
    .eq('organization_id', organizationId)
    .order('position', { ascending: false })
    .limit(1)
  return ((data?.[0]?.position as number | undefined) ?? -1) + 1
}

/** Lit les champs texte d'un formulaire (les fichiers sont ignorés). */
export function formValues(formData: FormData, keys: readonly string[]): Record<string, string> {
  return Object.fromEntries(keys.map((k) => [k, typeof formData.get(k) === 'string' ? (formData.get(k) as string) : '']))
}
