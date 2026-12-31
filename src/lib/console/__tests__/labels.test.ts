import { describe, expect, it } from 'vitest'
import { addStaffSchema, auditDetail, auditLabel, consoleErrorMessage, period, supportAccessSchema, updateStaffSchema } from '../labels'

describe('journal', () => {
  it('résume une activation en clair', () => {
    expect(auditLabel('subscription.granted')).toBe('Offre activée ou prolongée')
    expect(auditDetail({ action: 'subscription.granted', target_table: 'subscription_grants', metadata: { plan: 'business', amount_collected: 10000, method: 'cash', count: 1 } })).toBe(
      'Business · 10 000 FCFA · Espèces',
    )
  })
  it('garde le code d’une action inconnue et n’invente pas de détail', () => {
    expect(auditLabel('autre.action')).toBe('autre.action')
    expect(auditDetail({ action: 'autre.action', target_table: null, metadata: { session: 'x' } })).toBe('')
  })
})

describe('schémas', () => {
  it('refuse un rôle inconnu ou une adresse invalide', () => {
    expect(addStaffSchema.safeParse({ email: 'a@exemple.bf', role: 'support' }).success).toBe(true)
    expect(addStaffSchema.safeParse({ email: 'a@exemple.bf', role: 'owner' }).success).toBe(false)
    expect(addStaffSchema.safeParse({ email: 'pas une adresse', role: 'support' }).success).toBe(false)
  })
  it('exige un choix explicite d’accès', () => {
    const user = '7b1f8f0e-3f5b-4c53-9a4e-0d6a2f1f0a11'
    expect(updateStaffSchema.parse({ user, role: 'support', active: 'non' }).active).toBe(false)
    expect(updateStaffSchema.safeParse({ user, role: 'support', active: '' }).success).toBe(false)
  })
  it('exige un motif pour le mode support', () => {
    expect(supportAccessSchema.safeParse({ reason: '  ab ' }).success).toBe(false)
  })
  it('ramène une période inconnue à 30 jours', () => {
    expect([period('7'), period('8'), period(undefined)]).toEqual([7, 30, 30])
  })
  it('traduit les refus de la base', () => {
    expect(consoleErrorMessage('no_support_session')).toContain('Le client n’a pas ouvert')
    expect(consoleErrorMessage(undefined)).toContain('Réessayez')
  })
})
