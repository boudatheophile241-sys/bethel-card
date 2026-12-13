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
