import { describe, expect, it } from 'vitest'
import { formatSupportCode, normalizeSupportCode, supportPath } from '../code'

describe('codes des supports', () => {
  it('accepte un code saisi en minuscules, avec tiret ou espace', () => {
    expect(normalizeSupportCode('k7m-q2x')).toBe('K7MQ2X')
    expect(normalizeSupportCode('K7M Q2X')).toBe('K7MQ2X')
    expect(normalizeSupportCode('K7M%2DQ2X')).toBe('K7MQ2X')
  })

  it('refuse les signes ambigus, la mauvaise longueur et les encodages cassés', () => {
    for (const bad of ['K7MQ2O', 'K7MQ20', 'K7MQ2I', 'K7MQ2L', 'K7MQ21', 'K7MQ2', 'K7MQ2XY', '%E0%A4%A', '../../x']) {
      expect(normalizeSupportCode(bad)).toBeNull()
    }
  })

  it('affiche et construit les adresses', () => {
    expect(formatSupportCode('K7MQ2X')).toBe('K7M-Q2X')
    expect(supportPath('K7MQ2X')).toBe('/c/K7MQ2X')
    expect(supportPath('K7MQ2X', true)).toBe('/c/K7MQ2X?n=1')
  })
})
