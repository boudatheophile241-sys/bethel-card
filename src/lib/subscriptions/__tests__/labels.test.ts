import { describe, expect, it } from 'vitest'
import { grantSchema, quoteSchema, subscriptionErrorMessage } from '../labels'

const base = { plan: 'business', period: 'monthly', count: '1', method: 'orange_money', reference: '', note: 'Paiement reçu', expected_kind: 'new', expected_start: '2027-01-15T10:00:00.000+00:00', expected_current: '' }

describe('formulaire d’activation', () => {
  it('accepte un montant avec espaces et un montant vide', () => {
    expect(grantSchema.parse({ ...base, amount: '10 000' }).amount).toBe('10000')
    expect(grantSchema.parse({ ...base, amount: '' }).amount).toBe('')
  })
  it('refuse un montant non numérique, la version minimale et une durée excessive', () => {
    expect(grantSchema.safeParse({ ...base, amount: '10k' }).success).toBe(false)
    expect(quoteSchema.safeParse({ plan: 'minimal', period: 'monthly', count: 1 }).success).toBe(false)
    expect(quoteSchema.safeParse({ plan: 'business', period: 'trial', count: 1 }).success).toBe(false)
    expect(quoteSchema.safeParse({ plan: 'business', period: 'monthly', count: 37 }).success).toBe(false)
  })
  it('exige un motif', () => {
    expect(grantSchema.safeParse({ ...base, amount: '', note: '  ' }).success).toBe(false)
  })
})

describe('messages d’erreur', () => {
  it('traduit les refus de la base', () => {
    expect(subscriptionErrorMessage('downgrade_at_term')).toMatch(/échéance/)
    expect(subscriptionErrorMessage('stale_preview')).toMatch(/Rechargez/)
    expect(subscriptionErrorMessage(undefined)).toMatch(/Réessayez/)
  })
})
