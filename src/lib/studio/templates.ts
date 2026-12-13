import { FIXED_BLOCKS, type Block, type BlockType, type PageDocument } from './schema'

// Modèles de départ (studio-v1 § 6) : de simples ordres de blocs préréglés,
// génériques (pas « conçus pour votre secteur » : ce sera la phase 2).

export const TEMPLATES = {
  services: {
    name: 'Entreprise de services',
    hint: 'Services, équipe et réalisations d’abord. Pour le forage, le solaire, le BTP.',
    blocks: ['services', 'team', 'projects', 'quote', 'practical_info'],
  },
  vitrine: {
    name: 'Vitrine visuelle',
    hint: 'Les photos d’abord : réalisations et galerie, puis les services.',
    blocks: ['projects', 'gallery', 'services', 'quote', 'practical_info'],
  },
  express: {
    name: 'Contact express',
    hint: 'Court : présentation, infos pratiques et réseaux sociaux.',
    blocks: ['about', 'practical_info', 'social'],
  },
} as const satisfies Record<string, { name: string; hint: string; blocks: readonly BlockType[] }>

export type TemplateKey = keyof typeof TEMPLATES

/**
 * Applique un modèle : en-tête et actions, puis les blocs du modèle permis par
 * l'offre. Un bloc déjà présent garde ses réglages ; les autres blocs sont
 * retirés de la page (leurs données restent : services, photos…).
 */
export function applyTemplate(doc: PageDocument, key: TemplateKey, allowed: (t: BlockType) => boolean, create: (t: BlockType) => Block): PageDocument {
  const existing = (type: BlockType) => doc.blocks.find((b) => b.type === type)
  const fixed = FIXED_BLOCKS.map((type) => existing(type) ?? create(type))
  const body = TEMPLATES[key].blocks.filter(allowed).map((type) => {
    const block = existing(type)
    return block ? { ...block, hidden: false } : create(type)
  })
  return { ...doc, blocks: [...fixed, ...body] }
}
