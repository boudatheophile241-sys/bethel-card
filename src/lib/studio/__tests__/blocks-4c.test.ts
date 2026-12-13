import { describe, expect, it } from 'vitest'
import { DEFAULT_PAGE_DOCUMENT } from '../defaults'
import { blockSchema, pageDocumentSchema } from '../schema'
import { parseVideo } from '../video'

describe('liens vidéo', () => {
  it('reconnaît les formes courantes de YouTube', () => {
    for (const url of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ?si=abc',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    ]) {
      expect(parseVideo(url)).toEqual({ provider: 'youtube', id: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' })
    }
  })
  it('Facebook : lien conservé, ouvert chez Facebook', () => {
    expect(parseVideo('https://www.facebook.com/agm/videos/123')).toMatchObject({ provider: 'facebook' })
  })
  it('refuse le reste', () => {
    for (const url of ['http://www.youtube.com/watch?v=dQw4w9WgXcQ', 'https://vimeo.com/1', 'https://www.youtube.com/watch?v=<script>', 'javascript:alert(1)', 'https://user:pw@youtu.be/dQw4w9WgXcQ']) {
      expect(parseVideo(url)).toBeNull()
    }
  })
})

describe('nouveaux blocs', () => {
  it('liens : https seulement, vide accepté dans le brouillon', () => {
    expect(blockSchema.safeParse({ id: 'r', type: 'booking', settings: { url: 'https://calendly.com/agm' } }).success).toBe(true)
    expect(blockSchema.safeParse({ id: 'r', type: 'booking', settings: { url: '' } }).success).toBe(true)
    expect(blockSchema.safeParse({ id: 'r', type: 'booking', settings: { url: 'javascript:alert(1)' } }).success).toBe(false)
    expect(blockSchema.safeParse({ id: 't', type: 'text_button', settings: { buttonAction: 'link', buttonUrl: 'http://exemple.bf' } }).success).toBe(false)
    expect(blockSchema.safeParse({ id: 'v', type: 'video', settings: { url: 'https://vimeo.com/1' } }).success).toBe(false)
  })
  it('limites : 600 caractères de texte, 24 images, 5 documents', () => {
    expect(blockSchema.safeParse({ id: 't', type: 'text_button', settings: { text: 'a'.repeat(601) } }).success).toBe(false)
    const img = { mediaId: '0a000000-0000-4000-8000-0000000000e1' }
    expect(blockSchema.safeParse({ id: 'g', type: 'gallery', settings: { images: Array(25).fill(img) } }).success).toBe(false)
    expect(blockSchema.safeParse({ id: 'd', type: 'documents', settings: { files: Array(6).fill(img) } }).success).toBe(false)
    expect(blockSchema.safeParse({ id: 'g', type: 'gallery', settings: { images: [{ mediaId: '../autre' }] } }).success).toBe(false)
  })
  it('Galerie, Vidéo, Texte et bouton : plusieurs fois ; Documents et Rendez-vous : une fois', () => {
    const page = (blocks: object[]) => pageDocumentSchema.safeParse({ ...DEFAULT_PAGE_DOCUMENT, blocks: [...DEFAULT_PAGE_DOCUMENT.blocks, ...blocks] }).success
    expect(page([{ id: 'v1', type: 'video' }, { id: 'v2', type: 'video' }, { id: 't1', type: 'text_button' }, { id: 't2', type: 'text_button' }])).toBe(true)
    expect(page([{ id: 'r1', type: 'booking' }, { id: 'r2', type: 'booking' }])).toBe(false)
    expect(page([{ id: 'd1', type: 'documents' }, { id: 'd2', type: 'documents' }])).toBe(false)
  })
})

describe('modèles de départ', async () => {
  const { applyTemplate } = await import('../templates')
  const { ESSENTIAL_BLOCKS } = await import('../schema')
  const create = (type: string) => ({ id: `${type}-n`, type, hidden: false, settings: {} }) as never

  it('garde les réglages des blocs présents et retire les autres', () => {
    const doc = pageDocumentSchema.parse({
      ...DEFAULT_PAGE_DOCUMENT,
      blocks: DEFAULT_PAGE_DOCUMENT.blocks.map((b) => (b.type === 'services' ? { ...b, title: 'Nos métiers', hidden: true } : b)),
    })
    const next = pageDocumentSchema.parse(applyTemplate(doc, 'services', () => true, create))
    expect(next.blocks.map((b) => b.type)).toEqual(['header', 'actions', 'services', 'team', 'projects', 'quote', 'practical_info'])
    expect(next.blocks[2]).toMatchObject({ id: 'services', title: 'Nos métiers', hidden: false })
  })
  it('Starter : sans les blocs Business du modèle', () => {
    const next = applyTemplate(DEFAULT_PAGE_DOCUMENT, 'vitrine', (t) => ESSENTIAL_BLOCKS.includes(t), create)
    expect(next.blocks.map((b) => b.type)).toEqual(['header', 'actions', 'projects', 'services', 'quote', 'practical_info'])
  })
})

describe('documents', async () => {
  const { downloadName, fileSize } = await import('@/lib/content/format')
  it('nom de fichier sûr, tiré du libellé', () => {
    expect(downloadName('Brochure Énergie 2027 !', 'AGM')).toBe('brochure-energie-2027.pdf')
    expect(downloadName(undefined, 'AGM Énergie')).toBe('agm-energie.pdf')
    expect(downloadName('../../etc/passwd', 'x')).toBe('etc-passwd.pdf')
    expect(downloadName('***', '***')).toBe('document.pdf')
  })
  it('taille lisible', () => {
    expect(fileSize(900)).toBe('1 Ko')
    expect(fileSize(2621440)).toBe('2,5 Mo')
  })
})
