import { describe, expect, it } from 'vitest'
import { moderationErrorMessage, moderationSchema, reportSchema, reviewSchema, targetLabel } from '../labels'

const org = '7b1f8f0e-3f5b-4c53-9a4e-0d6a2f1f0a11'
const base = { org, level: 'warn', target: '', reason: 'Texte trompeur', report: '', flag: '' }

describe('signalement', () => {
  it('exige un motif et une explication', () => {
    expect(reportSchema.safeParse({ category: 'scam', message: 'Demande un virement', contact: '' }).success).toBe(true)
    expect(reportSchema.safeParse({ category: '', message: 'Demande un virement', contact: '' }).success).toBe(false)
    expect(reportSchema.safeParse({ category: 'scam', message: ' ab ', contact: '' }).success).toBe(false)
  })
})

describe('mesure de modération', () => {
  it('accepte un avertissement et convertit les origines vides', () => {
    expect(moderationSchema.parse(base)).toMatchObject({ report: null, flag: null })
  })
  it('exige le contenu visé pour un masquage, et un motif toujours', () => {
    expect(moderationSchema.safeParse({ ...base, level: 'hide_content' }).success).toBe(false)
    expect(moderationSchema.safeParse({ ...base, level: 'hide_content', target: `service:${org}` }).success).toBe(true)
    expect(moderationSchema.safeParse({ ...base, level: 'hide_content', target: 'users:1' }).success).toBe(false)
    expect(moderationSchema.safeParse({ ...base, reason: '   ' }).success).toBe(false)
  })
})

describe('badge', () => {
  it('exige un motif pour un refus, pas pour un accord', () => {
    expect(reviewSchema.safeParse({ request: org, decision: 'approve', reason: '' }).success).toBe(true)
    expect(reviewSchema.safeParse({ request: org, decision: 'reject', reason: '' }).success).toBe(false)
  })
})

it('traduit les erreurs de la base et les noms de blocs', () => {
  expect(moderationErrorMessage('already_applied')).toBe('Cette mesure est déjà en vigueur.')
  expect(moderationErrorMessage(undefined)).toContain('Réessayez')
  expect(targetLabel('Bloc de la page : gallery')).toBe('Bloc de la page : galerie')
  expect(targetLabel('Service : gallery')).toBe('Service : gallery')
})
