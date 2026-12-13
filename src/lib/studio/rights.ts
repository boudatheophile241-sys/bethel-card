import { DEFAULT_PAGE_DOCUMENT } from './defaults'
import { ACCENT_PRESETS, ESSENTIAL_BLOCKS, type PageDocument, type Theme } from './schema'
import type { ThemeRights } from './theme'

// Droits de l'offre à l'enregistrement (ADR 0005, droits-par-offre.md). Après
// une rétrogradation, ce qui existe déjà reste dans le document (masqué au
// rendu) ; seul l'ajout ou la modification d'un élément hors offre est refusé.

export type StudioRights = ThemeRights & { blocks: 'all' | 'essentials' | 'none'; versionHistory: boolean }

export function rightsError(doc: PageDocument, previous: PageDocument | null, rights: StudioRights): string | null {
  if (rights.blocks === 'none') return 'Votre offre ne permet pas de modifier la page. Renouvelez-la pour retrouver le Studio.'

  if (rights.blocks === 'essentials') {
    // Un bloc hors offre peut rester, changer de place ou être masqué ; il ne
    // peut être ni ajouté (même un second exemplaire) ni modifié.
    const before = new Map(previous?.blocks.map((b) => [b.id, b]) ?? [])
    const same = (b: PageDocument['blocks'][number]) => {
      const p = before.get(b.id)
      return p !== undefined && JSON.stringify({ ...p, hidden: false }) === JSON.stringify({ ...b, hidden: false })
    }
    if (doc.blocks.some((b) => !ESSENTIAL_BLOCKS.includes(b.type) && !same(b))) return 'Ce bloc est inclus à partir de l’offre Business.'
  }

  const advanced = rights.themeLevel === 'advanced' || rights.themeLevel === 'brand'
  if (!advanced) {
    const was = previous?.theme ?? DEFAULT_PAGE_DOCUMENT.theme
    const base = DEFAULT_PAGE_DOCUMENT.theme
    const keys = ['fontPair', 'surface', 'radius', 'density'] as const satisfies readonly (keyof Theme)[]
    for (const key of keys) {
      if (doc.theme[key] !== was[key] && doc.theme[key] !== base[key]) return 'Ce réglage du thème est inclus à partir de l’offre Business.'
    }
    if (!(doc.theme.accent in ACCENT_PRESETS) && doc.theme.accent !== was.accent) {
      return 'La couleur personnalisée est incluse à partir de l’offre Business.'
    }
  }
  if (!rights.removeBranding && !doc.theme.branding && (previous?.theme.branding ?? true)) {
    return 'Le retrait de la mention Bethel Card est inclus à partir de l’offre Business.'
  }
  return null
}
