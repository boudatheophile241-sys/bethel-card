import { describe, expect, it } from 'vitest'
import { DEFAULT_PAGE_DOCUMENT } from '../defaults'
import { rightsError, type StudioRights } from '../rights'
import { pageDocumentSchema, type PageDocument } from '../schema'
import { themeForRights, themeStyle } from '../theme'

const starter: StudioRights = { blocks: 'essentials', themeLevel: 'basic', removeBranding: false, versionHistory: false }
const business: StudioRights = { blocks: 'all', themeLevel: 'advanced', removeBranding: true, versionHistory: true }
const essentials = pageDocumentSchema.parse({
  ...DEFAULT_PAGE_DOCUMENT,
  blocks: DEFAULT_PAGE_DOCUMENT.blocks.filter((b) => b.type !== 'team' && b.type !== 'products'),
})
const withTheme = (doc: PageDocument, theme: Partial<PageDocument['theme']>) => ({ ...doc, theme: { ...doc.theme, ...theme } })

describe('droits de l’offre à l’enregistrement', () => {
  it('Starter : refuse d’ajouter un bloc Business', () => {
    expect(rightsError(DEFAULT_PAGE_DOCUMENT, essentials, starter)).toMatch(/Business/)
  })
  it('Starter : garde un bloc Business déjà présent (rétrogradation)', () => {
    expect(rightsError(DEFAULT_PAGE_DOCUMENT, DEFAULT_PAGE_DOCUMENT, starter)).toBeNull()
  })
  it('Starter : un bloc Business existant peut être déplacé ou masqué, pas modifié ni dupliqué', () => {
    const withText = pageDocumentSchema.parse({
      ...essentials,
      blocks: [...essentials.blocks, { id: 'texte-1', type: 'text_button', settings: { text: 'Bonjour' } }],
    })
    const hidden = { ...withText, blocks: withText.blocks.map((b) => (b.id === 'texte-1' ? { ...b, hidden: true } : b)) }
    expect(rightsError(hidden, withText, starter)).toBeNull()
    const edited = pageDocumentSchema.parse({
      ...withText,
      blocks: withText.blocks.map((b) => (b.id === 'texte-1' ? { ...b, settings: { text: 'Autre texte' } } : b)),
    })
    expect(rightsError(edited, withText, starter)).toMatch(/Business/)
    const twice = pageDocumentSchema.parse({ ...withText, blocks: [...withText.blocks, { id: 'texte-2', type: 'text_button' }] })
    expect(rightsError(twice, withText, starter)).toMatch(/Business/)
  })
  it('Starter : couleurs proposées oui, couleur libre et retrait de la mention non', () => {
    expect(rightsError(withTheme(essentials, { accent: 'prune' }), essentials, starter)).toBeNull()
    expect(rightsError(withTheme(essentials, { accent: '#1D5B9A' }), essentials, starter)).toMatch(/Business/)
    expect(rightsError(withTheme(essentials, { branding: false }), essentials, starter)).toMatch(/Business/)
    expect(rightsError(withTheme(essentials, { surface: 'sombre' }), essentials, starter)).toMatch(/Business/)
  })
  it('Business : tout est permis', () => {
    expect(rightsError(withTheme(DEFAULT_PAGE_DOCUMENT, { accent: '#1D5B9A', branding: false }), essentials, business)).toBeNull()
  })
  it('offre expirée : aucune modification', () => {
    expect(rightsError(essentials, essentials, { ...starter, blocks: 'none' })).toMatch(/Renouvelez/)
  })
})

describe('thème au rendu', () => {
  const theme = { ...DEFAULT_PAGE_DOCUMENT.theme, accent: '#1D5B9A', branding: false, surface: 'sombre' as const }
  it('Starter : revient aux réglages permis sans effacer le document', () => {
    const t = themeForRights(theme, { themeLevel: 'basic', removeBranding: false })
    expect(t).toMatchObject({ accent: 'vert', branding: true, surface: 'clair' })
  })
  it('Business : garde le thème', () => {
    expect(themeForRights(theme, { themeLevel: 'advanced', removeBranding: true })).toEqual(theme)
  })
  it('variables CSS : rien pour le vert Bethel, teintes calculées sinon', () => {
    expect(themeStyle(DEFAULT_PAGE_DOCUMENT.theme)).toBeUndefined()
    expect(themeStyle({ ...DEFAULT_PAGE_DOCUMENT.theme, accent: 'prune' })).toMatchObject({ '--color-vert': '#6B2E5F' })
  })
})

describe('fond sombre', () => {
  it('textes et liens lisibles (contraste AA) pour chaque couleur proposée', async () => {
    const { contrastRatio } = await import('../contrast')
    const { accentText, DARK_SURFACE } = await import('../theme')
    expect(contrastRatio(DARK_SURFACE.encre, DARK_SURFACE.carte)).toBeGreaterThanOrEqual(4.5)
    expect(contrastRatio(DARK_SURFACE.ardoise, DARK_SURFACE.carte)).toBeGreaterThanOrEqual(4.5)
    for (const accent of ['vert', 'nuit', 'bleu', 'ocre', 'prune'] as const) {
      for (const surface of ['clair', 'blanc', 'sombre'] as const) {
        const theme = { ...DEFAULT_PAGE_DOCUMENT.theme, accent, surface }
        const card = surface === 'sombre' ? DARK_SURFACE.carte : surface === 'blanc' ? '#F5F7F6' : '#FFFFFF'
        expect(contrastRatio(accentText(theme), card), `${accent} sur ${surface}`).toBeGreaterThanOrEqual(4.5)
      }
    }
  })
  it('la couleur Nuit devient le vert Bethel sur fond sombre', async () => {
    const { themeStyle } = await import('../theme')
    expect(themeStyle({ ...DEFAULT_PAGE_DOCUMENT.theme, accent: 'nuit', surface: 'sombre' })).toMatchObject({ '--color-vert': '#127A50' })
  })
})
