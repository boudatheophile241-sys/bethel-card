import { describe, expect, it } from 'vitest'
import { isRecoveryHash, parseRecoveryHash } from '../recovery'

const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl'

describe('lien de récupération', () => {
  it('lit la session renvoyée par Supabase', () => {
    expect(parseRecoveryHash(`#access_token=${jwt}&expires_in=3600&refresh_token=abcDEF123_-x&token_type=bearer&type=recovery`)).toEqual({
      kind: 'session',
      accessToken: jwt,
      refreshToken: 'abcDEF123_-x',
    })
  })
  it('reconnaît un lien expiré ou déjà utilisé', () => {
    expect(parseRecoveryHash('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid')).toEqual({ kind: 'error', expired: true })
    expect(parseRecoveryHash('#error=server_error')).toEqual({ kind: 'error', expired: false })
  })
  it('ignore une autre partie « # » ou une session mal formée', () => {
    expect(parseRecoveryHash('')).toEqual({ kind: 'none' })
    expect(parseRecoveryHash('#services')).toEqual({ kind: 'none' })
    expect(parseRecoveryHash(`#access_token=${jwt}&refresh_token=abcDEF123&type=signup`)).toEqual({ kind: 'none' })
    expect(parseRecoveryHash('#access_token=<script>&refresh_token=abcDEF123&type=recovery')).toEqual({ kind: 'none' })
  })
  it('repère un lien à faire suivre vers la page du nouveau mot de passe', () => {
    expect(isRecoveryHash(`#access_token=${jwt}&type=recovery`)).toBe(true)
    expect(isRecoveryHash('#error=access_denied&error_code=otp_expired')).toBe(true)
    expect(isRecoveryHash('#equipe')).toBe(false)
  })
})
