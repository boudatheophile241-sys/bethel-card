import 'server-only'
import { createServiceClient } from '@/lib/supabase/service'

/**
 * Retire du stockage les fichiers des comptes supprimés (file storage_purge,
 * ADR 0023). Un fichier ne sort de la file qu'une fois retiré : en cas
 * d'erreur, nouvelle tentative à la tâche suivante.
 */
export async function purgeErasedFiles(limit = 200): Promise<number> {
  const service = createServiceClient()
  const { data, error } = await service.from('storage_purge').select('bucket, path').order('queued_at').limit(limit)
  if (error) throw new Error('File des fichiers à retirer indisponible.')
  let removed = 0
  for (const bucket of new Set((data ?? []).map((r) => r.bucket as string))) {
    const paths = (data ?? []).filter((r) => r.bucket === bucket).map((r) => r.path as string)
    const { error: removeError } = await service.storage.from(bucket).remove(paths)
    if (removeError) continue
    // Un par un : une liste de 200 chemins dépasserait la longueur d'une adresse.
    for (const path of paths) {
      const { error: deleteError } = await service.from('storage_purge').delete().eq('bucket', bucket).eq('path', path)
      if (!deleteError) removed += 1
    }
  }
  return removed
}
