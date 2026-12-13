import { describe, expect, it } from 'vitest'
import { safeNextPath } from '../next-path'

describe('adresse de retour après connexion', () => {
  it('accepte l’activation d’un code et l’administration', () => {
    expect(safeNextPath('/activer/K7MQ2X')).toBe('/activer/K7MQ2X')
    expect(safeNextPath('/admin')).toBe('/admin')
    expect(safeNextPath('/admin/supports')).toBe('/admin/supports')
  })

  it('refuse toute autre adresse (redirection ouverte)', () => {
    for (const bad of ['//evil.example', 'https://evil.example', '/activer/K7MQ2X/../../x', '/activer/K7MQ2X?x=1', '/espace', '/\\evil', '', null, 42]) {
      expect(safeNextPath(bad)).toBeNull()
    }
  })
})
