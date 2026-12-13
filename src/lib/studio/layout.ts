import { DEFAULT_PAGE_DOCUMENT } from './defaults'
import { ESSENTIAL_BLOCKS, blockSchema, themeSchema, type Block, type Theme } from './schema'
import { themeForRights, type ThemeRights } from './theme'

// Mise en page à afficher sur la page publique. La base renvoie la version
// publiée, déjà sans blocs masqués ni blocs hors offre (published_layout).
// On la relit avec le schéma : un bloc inconnu ou abîmé est ignoré au lieu de
// casser la page.

export type RawLayout = { version: number; schema_version: number; theme: unknown; blocks: unknown[] } | null | undefined

export type ResolvedLayout = { theme: Theme; blocks: Block[]; version: number | null }

const ALL_RIGHTS: ThemeRights = { themeLevel: 'brand', removeBranding: true }

export function resolveLayout(raw: RawLayout, studioBlocks: 'all' | 'essentials' = 'all', rights: ThemeRights = ALL_RIGHTS): ResolvedLayout {
  if (!raw) {
    const blocks = DEFAULT_PAGE_DOCUMENT.blocks.filter((b) => studioBlocks === 'all' || ESSENTIAL_BLOCKS.includes(b.type))
    return { theme: DEFAULT_PAGE_DOCUMENT.theme, blocks, version: null }
  }
  const theme = themeSchema.safeParse(raw.theme ?? {})
  const blocks: Block[] = []
  for (const item of raw.blocks ?? []) {
    const parsed = blockSchema.safeParse(item)
    if (parsed.success && !parsed.data.hidden) blocks.push(parsed.data)
  }
  return { theme: themeForRights(theme.success ? theme.data : DEFAULT_PAGE_DOCUMENT.theme, rights), blocks, version: raw.version }
}

/**
 * Sur ordinateur, la demande de devis et les infos pratiques vont dans la
 * colonne de contact, à droite ; sur téléphone, tout suit l'ordre choisi.
 */
export const SIDE_BLOCKS: readonly Block['type'][] = ['quote', 'practical_info']
