import 'server-only'

// Vérification du captcha Cloudflare Turnstile (ADR 0008), côté serveur.
// L'adresse IP du visiteur n'est pas transmise à Cloudflare (champ facultatif).

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export type CaptchaResult = { ok: true } | { ok: false; reason: 'missing' | 'not_configured' | 'rejected' | 'unavailable' }

export async function verifyCaptcha(token: FormDataEntryValue | null): Promise<CaptchaResult> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  // Sans clé, on refuse : jamais de captcha « simulé ».
  if (!secret) return { ok: false, reason: 'not_configured' }
  if (typeof token !== 'string' || token.length === 0 || token.length > 2048) return { ok: false, reason: 'missing' }

  try {
    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    })
    if (!response.ok) return { ok: false, reason: 'unavailable' }
    const data = (await response.json()) as { success?: boolean }
    return data.success === true ? { ok: true } : { ok: false, reason: 'rejected' }
  } catch {
    return { ok: false, reason: 'unavailable' }
  }
}
