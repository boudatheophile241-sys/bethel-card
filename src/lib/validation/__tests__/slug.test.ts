import { describe, expect, it } from 'vitest'
import { slugify, slugProblem } from '../slug'

describe('slugify', () => {
  it('retire les accents, met en minuscules et remplace les espaces', () => {
    expect(slugify('Énergie Solaire du Faso')).toBe('energie-solaire-du-faso')
  })
  it('transforme « & » en « et » et fusionne les séparateurs', () => {
    expect(slugify('Kaboré & Fils  --  SARL')).toBe('kabore-et-fils-sarl')
  })
  it('ne laisse pas de tiret en début ou en fin, même après coupure', () => {
    const s = slugify(`${'a'.repeat(39)} b`)
    expect(s.length).toBeLessThanOrEqual(40)
    expect(s.endsWith('-')).toBe(false)
  })
})

describe('slugProblem', () => {
  it.each([
    ['sahel-forage', null],
    ['ab', 'too_short'],
    ['a'.repeat(41), 'too_long'],
    ['sahel--forage', 'format'],
    ['-sahel', 'format'],
    ['Sahel', 'format'],
    ['tarifs', 'reserved'],
    ['espace', 'reserved'],
  ])('%s → %s', (slug, expected) => {
    expect(slugProblem(slug)).toBe(expected)
  })
})
