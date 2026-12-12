import sharp from 'sharp'

// Traitement des images envoyées par les entreprises (étape 2a).
// Toute image est décodée puis réencodée en WebP côté serveur :
//   - formats d'entrée acceptés : JPEG, PNG, WebP, AVIF ; jamais de SVG
//     (un SVG peut contenir du script) ;
//   - orientation appliquée, puis métadonnées retirées (sharp ne recopie
//     aucune métadonnée par défaut) : la position GPS enregistrée par les
//     téléphones ne quitte jamais le serveur ;
//   - taille bornée (légèreté en 3G) ; une image n'est jamais agrandie.
// Le stockage n'accepte que le WebP : aucune image ne peut l'atteindre sans
// passer par ici.

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
const MAX_INPUT_PIXELS = 50_000_000
const ACCEPTED_FORMATS = new Set(['jpeg', 'png', 'webp', 'avif', 'heif'])

export type ImageVariant = 'logo' | 'cover' | 'photo' | 'portrait'

const VARIANTS: Record<ImageVariant, { max: number; quality: number }> = {
  logo: { max: 512, quality: 90 },
  portrait: { max: 800, quality: 80 },
  cover: { max: 2000, quality: 78 },
  photo: { max: 2000, quality: 78 },
}

export type ProcessedImage = { data: Buffer; width: number; height: number; bytes: number }

export class ImageError extends Error {}

export async function processImage(input: Buffer, variant: ImageVariant): Promise<ProcessedImage> {
  if (input.byteLength === 0) throw new ImageError('Le fichier est vide.')
  if (input.byteLength > MAX_UPLOAD_BYTES) throw new ImageError('Image trop lourde : 10 Mo au maximum.')

  let format: string | undefined
  try {
    format = (await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS }).metadata()).format
  } catch {
    throw new ImageError('Fichier illisible : envoyez une photo JPEG, PNG ou WebP.')
  }
  if (!format || !ACCEPTED_FORMATS.has(format)) {
    throw new ImageError('Format refusé : envoyez une photo JPEG, PNG ou WebP.')
  }

  const { max, quality } = VARIANTS[variant]
  try {
    const { data, info } = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, animated: false })
      .rotate()
      .resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
      .webp({ quality, effort: 4 })
      .toBuffer({ resolveWithObject: true })
    return { data, width: info.width, height: info.height, bytes: info.size }
  } catch {
    throw new ImageError('Cette image n’a pas pu être traitée. Essayez avec une autre photo.')
  }
}
