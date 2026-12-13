import { describe, expect, it } from 'vitest'
import { contrastRatio, readableWithWhite } from '../contrast'
import { DEFAULT_PAGE_DOCUMENT } from '../defaults'
import { resolveLayout } from '../layout'
import { accentColor, pageDocumentSchema, themeSchema } from '../schema'

const doc = (blocks: unknown[], theme: unknown = {}) => ({ schemaVersion: 1, theme, blocks })
const fixed = [
  { id: 'h', type: 'header' },
  { id: 'a', type: 'actions' },
]

describe('contraste', () => {
  it('calcule les ratios de référence', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 0)
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5)
  })
  it('les 5 couleurs proposées sont lisibles avec du texte blanc', () => {
    for (const accent of ['vert', 'nuit', 'bleu', 'ocre', 'prune'] as const) {
      expect(readableWithWhite(accentColor(accent))).toBe(true)
    }
  })
})

describe('thème', () => {
  it('applique les valeurs par défaut', () => {
    expect(themeSchema.parse({})).toEqual({ accent: 'vert', fontPair: 'moderne', surface: 'clair', radius: 'arrondi', density: 'standard', branding: true })
  })
  it('accepte une couleur libre lisible et la met en majuscules', () => {
    expect(themeSchema.parse({ accent: '#1d5b9a' }).accent).toBe('#1D5B9A')
  })
  it('refuse une couleur illisible ou mal écrite', () => {
    expect(themeSchema.safeParse({ accent: '#F5F7F6' }).success).toBe(false)
    expect(themeSchema.safeParse({ accent: 'red' }).success).toBe(false)
    expect(themeSchema.safeParse({ accent: 'url(javascript:alert(1))' }).success).toBe(false)
  })
})

describe('document de page', () => {
  it('la mise en page par défaut est valide', () => {
    expect(pageDocumentSchema.safeParse(DEFAULT_PAGE_DOCUMENT).success).toBe(true)
  })
  it('exige En-tête puis Barre d’actions en tête', () => {
    expect(pageDocumentSchema.safeParse(doc([{ id: 'a', type: 'actions' }, { id: 'h', type: 'header' }])).success).toBe(false)
    expect(pageDocumentSchema.safeParse(doc([...fixed, { id: 's', type: 'services' }])).success).toBe(true)
  })
  it('refuse un bloc fixe masqué, un bloc en double, un identifiant en double', () => {
    expect(pageDocumentSchema.safeParse(doc([{ id: 'h', type: 'header', hidden: true }, fixed[1]])).success).toBe(false)
    expect(pageDocumentSchema.safeParse(doc([...fixed, { id: 's', type: 'services' }, { id: 's2', type: 'services' }])).success).toBe(false)
    expect(pageDocumentSchema.safeParse(doc([...fixed, { id: 'h', type: 'about' }])).success).toBe(false)
  })
  it('refuse un type de bloc inconnu et le HTML n’a pas de champ où aller', () => {
    expect(pageDocumentSchema.safeParse(doc([...fixed, { id: 'x', type: 'html', settings: { html: '<script>' } }])).success).toBe(false)
  })
  it('réseaux sociaux : https seulement', () => {
    const social = (url: string) => doc([...fixed, { id: 'r', type: 'social', settings: { accounts: [{ network: 'facebook', url }] } }])
    expect(pageDocumentSchema.safeParse(social('https://facebook.com/agm')).success).toBe(true)
    for (const bad of ['javascript:alert(1)', 'http://facebook.com/agm', 'https://user:pass@facebook.com', 'data:text/html,x']) {
      expect(pageDocumentSchema.safeParse(social(bad)).success).toBe(false)
    }
  })
  it('limite la longueur des titres', () => {
    expect(pageDocumentSchema.safeParse(doc([...fixed, { id: 'p', type: 'about', title: 'x'.repeat(61) }])).success).toBe(false)
  })
})

describe('mise en page affichée', () => {
  it('rien de publié : mise en page par défaut, limitée aux blocs essentiels en Starter', () => {
    expect(resolveLayout(null).blocks.map((b) => b.type)).toEqual(DEFAULT_PAGE_DOCUMENT.blocks.map((b) => b.type))
    const starter = resolveLayout(null, 'essentials').blocks.map((b) => b.type)
    expect(starter).not.toContain('team')
    expect(starter).not.toContain('products')
  })
  it('version publiée : garde l’ordre, ignore les blocs inconnus ou abîmés', () => {
    const layout = resolveLayout({
      version: 3,
      schema_version: 1,
      theme: { accent: 'prune' },
      blocks: [...fixed, { id: 'p', type: 'projects', settings: { count: 3 } }, { id: 'z', type: 'inconnu' }, { id: 's', type: 'services' }],
    })
    expect(layout.blocks.map((b) => b.type)).toEqual(['header', 'actions', 'projects', 'services'])
    expect(layout.theme.accent).toBe('prune')
    expect(layout.version).toBe(3)
  })
})
