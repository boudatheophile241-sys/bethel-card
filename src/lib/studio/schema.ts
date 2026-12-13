import { z } from 'zod'
import { readableWithWhite } from './contrast'
import { parseVideo } from './video'

// Document de page du Studio v1 (docs/phase-0/studio-v1.md, ADR 0005, 0016).
//
// Règles de compatibilité : ajouter un type de bloc ou un réglage avec une
// valeur par défaut ne change pas `schemaVersion`. Toute modification qui rend
// un ancien document invalide passe à la version suivante, avec une fonction
// de migration testée (migrate.ts).

export const SCHEMA_VERSION = 1

// ------------------------------------------------------------------ thème
export const ACCENT_PRESETS = {
  vert: '#127A50',
  nuit: '#0A1F17',
  bleu: '#1D5B9A',
  ocre: '#A6531A',
  prune: '#6B2E5F',
} as const
export type AccentPreset = keyof typeof ACCENT_PRESETS
const PRESET_KEYS = Object.keys(ACCENT_PRESETS) as [AccentPreset, ...AccentPreset[]]

const customAccent = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, 'Couleur invalide : code à 6 chiffres, par exemple #127A50.')
  .transform((v) => v.toUpperCase())
  .refine(readableWithWhite, 'Couleur trop claire : le texte des boutons serait illisible.')

export const themeSchema = z.object({
  accent: z.union([z.enum(PRESET_KEYS), customAccent]).default('vert'),
  fontPair: z.enum(['moderne', 'institutionnel', 'sobre']).default('moderne'),
  surface: z.enum(['clair', 'blanc', 'sombre']).default('clair'),
  radius: z.enum(['arrondi', 'doux', 'droit']).default('arrondi'),
  density: z.enum(['aeree', 'standard', 'compacte']).default('standard'),
  /** Mention « Page créée avec Bethel Card » (retrait possible dès Business). */
  branding: z.boolean().default(true),
})
export type Theme = z.infer<typeof themeSchema>

export function accentColor(accent: Theme['accent']): string {
  return accent in ACCENT_PRESETS ? ACCENT_PRESETS[accent as AccentPreset] : accent
}

// ------------------------------------------------------------------ blocs
const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `${max} caractères au plus.`)
    .optional()
    .transform((v) => (v ? v : undefined))

const common = {
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,40}$/, 'Identifiant de bloc invalide.'),
  hidden: z.boolean().default(false),
  title: text(60),
  intro: text(240),
}

const httpsUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => {
    try {
      const url = new URL(v)
      return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.')
    } catch {
      return false
    }
  }, 'Lien invalide : seules les adresses https:// sont acceptées.')

/** Lien facultatif : vide accepté dans le brouillon, sinon https valide. */
const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => (v && v !== 'https://' ? v : undefined))
  .refine((v) => v === undefined || httpsUrl.safeParse(v).success, 'Lien invalide : seules les adresses https:// sont acceptées.')

const videoUrl = optionalHttpsUrl.refine((v) => v === undefined || parseVideo(v) !== null, 'Lien vidéo invalide : collez l’adresse d’une vidéo YouTube ou Facebook.')

export const BUTTON_ACTIONS = ['quote', 'whatsapp', 'call', 'link'] as const
const mediaId = z.uuid('Fichier invalide.')

export const SOCIAL_NETWORKS = ['facebook', 'linkedin', 'instagram', 'tiktok', 'youtube', 'x'] as const

const block = <T extends string, S extends z.ZodRawShape>(type: T, settings: S) =>
  z.object({ ...common, type: z.literal(type), // Tous les réglages ont une valeur par défaut : un objet vide est valide.
  settings: z.object(settings).prefault({} as z.input<z.ZodObject<S>>) })

export const blockSchema = z.discriminatedUnion('type', [
  block('header', { showOpenStatus: z.boolean().default(true) }),
  block('actions', {}),
  block('about', {}),
  block('services', { showPrice: z.boolean().default(true) }),
  block('products', { showPrice: z.boolean().default(true) }),
  block('projects', { count: z.union([z.literal(3), z.literal(6), z.literal(9)]).default(6) }),
  block('team', { groupByDepartment: z.boolean().default(true) }),
  block('quote', {}),
  block('practical_info', {}),
  block('social', {
    accounts: z.array(z.object({ network: z.enum(SOCIAL_NETWORKS), url: httpsUrl })).max(8, '8 comptes au plus.').default([]),
  }),
  block('gallery', {
    images: z.array(z.object({ mediaId, caption: text(120) })).max(24, '24 images au plus.').default([]),
    ratio: z.enum(['square', '4:3', '16:9']).default('4:3'),
  }),
  block('video', { url: videoUrl }),
  block('documents', {
    files: z.array(z.object({ mediaId, label: text(80) })).max(5, '5 documents au plus.').default([]),
  }),
  block('text_button', {
    text: text(600),
    buttonLabel: text(40),
    buttonAction: z.enum(BUTTON_ACTIONS).default('whatsapp'),
    buttonUrl: optionalHttpsUrl,
  }),
  block('booking', { buttonLabel: text(40), url: optionalHttpsUrl }),
])
export type Block = z.infer<typeof blockSchema>
export type BlockType = Block['type']

/** Blocs fixes : toujours présents, toujours en premier, dans cet ordre. */
export const FIXED_BLOCKS = ['header', 'actions'] as const satisfies readonly BlockType[]

/** Blocs disponibles dès Starter (ADR 0005) ; les autres demandent Business. */
/** Blocs qu'on peut placer plusieurs fois sur la page (studio-v1 § 3). */
export const MULTIPLE_BLOCKS: readonly BlockType[] = ['gallery', 'video', 'text_button']

export const ESSENTIAL_BLOCKS: readonly BlockType[] = ['header', 'actions', 'about', 'services', 'projects', 'quote', 'practical_info', 'social']

export const pageDocumentSchema = z
  .object({
    schemaVersion: z.literal(SCHEMA_VERSION),
    theme: themeSchema,
    blocks: z.array(blockSchema).max(40, '40 blocs au plus.'),
  })
  .superRefine((doc, ctx) => {
    FIXED_BLOCKS.forEach((type, index) => {
      if (doc.blocks[index]?.type !== type) {
        ctx.addIssue({ code: 'custom', path: ['blocks', index], message: `Le bloc « ${type} » doit être en position ${index + 1}.` })
      }
    })
    const seen = new Set<string>()
    const ids = new Set<string>()
    doc.blocks.forEach((b, index) => {
      if (seen.has(b.type) && !MULTIPLE_BLOCKS.includes(b.type)) ctx.addIssue({ code: 'custom', path: ['blocks', index], message: `Bloc « ${b.type} » en double.` })
      if (ids.has(b.id)) ctx.addIssue({ code: 'custom', path: ['blocks', index, 'id'], message: 'Identifiant en double.' })
      seen.add(b.type)
      ids.add(b.id)
    })
    FIXED_BLOCKS.forEach((type) => {
      if (doc.blocks.find((b) => b.type === type)?.hidden) {
        ctx.addIssue({ code: 'custom', path: ['blocks'], message: `Le bloc « ${type} » ne peut pas être masqué.` })
      }
    })
  })
export type PageDocument = z.infer<typeof pageDocumentSchema>
