// Lien « mot de passe oublié » valable dans n'importe quel navigateur.
// Supabase renvoie vers notre page avec la session dans la partie « # » de
// l'adresse (jamais envoyée aux serveurs). Avant, le lien exigeait d'être
// ouvert dans le navigateur qui l'avait demandé : ouvert depuis l'application
// Gmail sur iPhone, il paraissait « expiré » aussitôt.

export type RecoveryHash =
  | { kind: 'session'; accessToken: string; refreshToken: string }
  | { kind: 'error'; expired: boolean }
  | { kind: 'none' }

const JWT = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/
const REFRESH = /^[A-Za-z0-9_-]{8,512}$/

/** Lit la partie « # » renvoyée par Supabase après un lien de récupération. */
export function parseRecoveryHash(hash: string): RecoveryHash {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  if (params.has('error') || params.has('error_code')) {
    return { kind: 'error', expired: params.get('error_code') === 'otp_expired' }
  }
  const accessToken = params.get('access_token') ?? ''
  const refreshToken = params.get('refresh_token') ?? ''
  if (params.get('type') === 'recovery' && accessToken.length <= 4096 && JWT.test(accessToken) && REFRESH.test(refreshToken)) {
    return { kind: 'session', accessToken, refreshToken }
  }
  return { kind: 'none' }
}

/** La partie « # » vient-elle d'un lien de récupération (pour la faire suivre) ? */
export function isRecoveryHash(hash: string): boolean {
  return /(^|[#&])type=recovery(&|$)/.test(hash) || /(^|[#&])error_code=/.test(hash)
}
