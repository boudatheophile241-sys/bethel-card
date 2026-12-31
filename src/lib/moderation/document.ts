import 'server-only'
import { ImageError, processImage } from '@/lib/content/images'

// Justificatif RCCM : photo (réencodée, sans position GPS) ou PDF. Le type est
// lu dans le contenu du fichier, jamais dans son nom ni dans le type annoncé.

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024

export type PreparedDocument = { data: Buffer; mime: 'image/webp' | 'application/pdf'; extension: 'webp' | 'pdf' }

export async function prepareDocument(file: FormDataEntryValue | null): Promise<PreparedDocument | { error: string }> {
  if (!(file instanceof File) || file.size === 0) return { error: 'Ajoutez une photo ou un PDF de votre RCCM.' }
  if (file.size > 10 * 1024 * 1024) return { error: 'Fichier trop lourd : 10 Mo au maximum.' }
  const data = Buffer.from(await file.arrayBuffer())
  if (data.subarray(0, 5).toString('latin1') === '%PDF-') {
    if (data.byteLength > MAX_DOCUMENT_BYTES) return { error: 'PDF trop lourd : 5 Mo au maximum.' }
    return { data, mime: 'application/pdf', extension: 'pdf' }
  }
  try {
    return { data: (await processImage(data, 'photo')).data, mime: 'image/webp', extension: 'webp' }
  } catch (e) {
    return { error: e instanceof ImageError ? 'Fichier refusé : envoyez une photo (JPEG, PNG) ou un PDF.' : 'Ce fichier n’a pas pu être lu.' }
  }
}
