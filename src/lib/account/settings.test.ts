import { describe, expect, it } from 'vitest'
import { COMPANY, missingCompanyInfo } from '@/lib/legal/company'
import { accountErrorMessage, deletionSchema, retentionSchema } from './settings'

describe('réglages des données', () => {
  it('accepte seulement 6, 12 ou 24 mois', () => {
    for (const v of ['6', '12', '24']) expect(retentionSchema.safeParse({ months: v }).success).toBe(true)
    for (const v of ['', '0', '36', 'abc', null]) expect(retentionSchema.safeParse({ months: v }).success).toBe(false)
  })
  it('exige le nom de l’entreprise', () => {
    expect(deletionSchema.safeParse({ confirm: '   ' }).success).toBe(false)
    expect(deletionSchema.parse({ confirm: ' AGM ' }).confirm).toBe('AGM')
  })
  it('ne montre jamais l’erreur brute de la base', () => {
    expect(accountErrorMessage('relation "x" does not exist')).toBe('L’enregistrement a échoué. Réessayez.')
    expect(accountErrorMessage('name_mismatch')).toContain('nom')
  })
  it('annonce une page provisoire tant qu’une information légale manque', () => {
    const full = { ...COMPANY, legalForm: 'x', rccm: 'x', ifu: 'x', address: 'x', phone: 'x', email: 'x' }
    expect(missingCompanyInfo(full)).toBe(false)
    expect(missingCompanyInfo({ ...full, ifu: null })).toBe(true)
  })
})
