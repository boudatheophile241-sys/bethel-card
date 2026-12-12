import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { ImageError, processImage } from '../images'

async function jpegWithGps(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: '#127A50' } })
    .jpeg()
    .withExif({
      IFD0: { Copyright: 'Test', Make: 'Telephone' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '12/1 22/1 0/1', GPSLongitudeRef: 'W', GPSLongitude: '1/1 31/1 0/1' },
    })
    .toBuffer()
}

describe('processImage', () => {
  it('réencode en WebP et retire les métadonnées (position GPS comprise)', async () => {
    const input = await jpegWithGps(1200, 800)
    expect((await sharp(input).metadata()).exif).toBeDefined()

    const out = await processImage(input, 'photo')
    const meta = await sharp(out.data).metadata()
    expect(meta.format).toBe('webp')
    expect(meta.exif).toBeUndefined()
    expect(meta.icc).toBeUndefined()
    expect(out.data.includes(Buffer.from('GPS'))).toBe(false)
    expect(out.data.includes(Buffer.from('Telephone'))).toBe(false)
  })

  it('borne la taille sans déformer ni agrandir', async () => {
    const big = await processImage(await jpegWithGps(4000, 3000), 'photo')
    expect([big.width, big.height]).toEqual([2000, 1500])

    const logo = await processImage(await jpegWithGps(1600, 400), 'logo')
    expect([logo.width, logo.height]).toEqual([512, 128])

    const small = await processImage(await jpegWithGps(300, 200), 'photo')
    expect([small.width, small.height]).toEqual([300, 200])
  })

  it('refuse le SVG, même déguisé', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>')
    await expect(processImage(svg, 'photo')).rejects.toBeInstanceOf(ImageError)
  })

  it('refuse un fichier qui n’est pas une image', async () => {
    await expect(processImage(Buffer.from('%PDF-1.7 pas une image'), 'photo')).rejects.toBeInstanceOf(ImageError)
    await expect(processImage(Buffer.alloc(0), 'photo')).rejects.toThrow('vide')
  })
})
