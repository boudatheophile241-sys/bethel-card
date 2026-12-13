import { describe, expect, it } from 'vitest'
import { leadFormSchema } from '../schema'

const base = { name: 'Jean Kaboré', whatsapp: '70 11 22 33', message: 'Forage pour une maison', consent: 'on' }

describe('formulaire de demande de devis', () => {
  it('accepte une demande minimale et normalise le numéro', () => {
    const r = leadFormSchema.parse(base)
    expect(r.whatsapp).toBe('+22670112233')
    expect(r.email).toBeUndefined()
    expect(r.service).toBeUndefined()
  })

  it('exige le consentement', () => {
    expect(leadFormSchema.safeParse({ ...base, consent: undefined }).success).toBe(false)
  })

  it('refuse un numéro invalide et un message trop long', () => {
    expect(leadFormSchema.safeParse({ ...base, whatsapp: '12' }).success).toBe(false)
    expect(leadFormSchema.safeParse({ ...base, message: 'x'.repeat(1001) }).success).toBe(false)
  })

  it('champs facultatifs vides ignorés, e-mail normalisé', () => {
    const r = leadFormSchema.parse({ ...base, email: ' Jean@Exemple.BF ', locality: '', service: '' })
    expect(r.email).toBe('jean@exemple.bf')
    expect(r.locality).toBeUndefined()
    expect(r.service).toBeUndefined()
  })

  it('refuse un service qui n’est pas un identifiant', () => {
    expect(leadFormSchema.safeParse({ ...base, service: 'forage' }).success).toBe(false)
  })

  it('ignore un code de support mal formé au lieu de bloquer la demande', () => {
    expect(leadFormSchema.parse({ ...base, via: '<script>' }).via).toBeUndefined()
    expect(leadFormSchema.parse({ ...base, via: 'AAAA22' }).via).toBe('AAAA22')
  })
})
