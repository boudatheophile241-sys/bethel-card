import { describe, expect, it } from 'vitest'
import { createOrganizationSchema, passwordSchema, signUpSchema, whatsappBfSchema } from '../schemas'

describe('whatsappBfSchema', () => {
  it.each([
    ['70 11 22 33', '+22670112233'],
    ['70.11.22.33', '+22670112233'],
    ['+226 70 11 22 33', '+22670112233'],
    ['0022670112233', '+22670112233'],
  ])('normalise %s', (input, expected) => {
    expect(whatsappBfSchema.parse(input)).toBe(expected)
  })
  it.each(['7011223', '+33612345678', 'abcdefgh', ''])('refuse %s', (input) => {
    expect(whatsappBfSchema.safeParse(input).success).toBe(false)
  })
})

describe('passwordSchema', () => {
  it('exige 8 caractères, des lettres et des chiffres', () => {
    expect(passwordSchema.safeParse('abc12345').success).toBe(true)
    expect(passwordSchema.safeParse('abcdefgh').success).toBe(false)
    expect(passwordSchema.safeParse('12345678').success).toBe(false)
    expect(passwordSchema.safeParse('ab1').success).toBe(false)
  })
})

describe('signUpSchema', () => {
  it('normalise l’adresse e-mail', () => {
    const r = signUpSchema.parse({ firstName: ' Awa ', lastName: 'Ouédraogo', email: ' Awa@Exemple.BF ', password: 'motdepasse1' })
    expect(r.email).toBe('awa@exemple.bf')
    expect(r.firstName).toBe('Awa')
  })
})

describe('createOrganizationSchema', () => {
  const valid = { name: 'Sahel Forage', slug: 'sahel-forage', kind: 'company', sector: 'Forage et eau', whatsapp: '70112233' }
  it('accepte une organisation valide', () => {
    expect(createOrganizationSchema.parse(valid).whatsapp).toBe('+22670112233')
  })
  it('refuse une adresse réservée avec un message en français', () => {
    const r = createOrganizationSchema.safeParse({ ...valid, slug: 'admin' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0].message).toMatch(/réservée/)
  })
  it('refuse un secteur hors liste', () => {
    expect(createOrganizationSchema.safeParse({ ...valid, sector: 'Casino' }).success).toBe(false)
  })
})
