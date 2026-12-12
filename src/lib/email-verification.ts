import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { publicEnv } from '@/lib/env'
import { emailChannel } from '@/lib/notifications/channel'
import { createServiceClient } from '@/lib/supabase/service'

// Vérification de l'adresse e-mail par jeton (ADR 0012).
// La page est en ligne sans attendre ; la vérification sécurise le compte et
// ouvre la réception des demandes de clients.

const TOKEN_TTL_HOURS = 24
const MAX_SENDS_PER_HOUR = 3

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export type SendResult = 'sent' | 'rate_limited'

export async function sendVerificationEmail(user: { id: string; email: string; firstName?: string | null }): Promise<SendResult> {
  const service = createServiceClient()

  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString()
  const { count, error: countError } = await service
    .from('email_verifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('created_at', since)
  if (countError) throw new Error(`Vérification d'e-mail : ${countError.message}`)
  if ((count ?? 0) >= MAX_SENDS_PER_HOUR) return 'rate_limited'

  const token = randomBytes(32).toString('base64url')
  const { error } = await service.from('email_verifications').insert({
    user_id: user.id,
    email: user.email,
    token_hash: hashToken(token),
    expires_at: new Date(Date.now() + TOKEN_TTL_HOURS * 60 * 60 * 1000).toISOString(),
  })
  if (error) throw new Error(`Vérification d'e-mail : ${error.message}`)

  const link = `${publicEnv().NEXT_PUBLIC_SITE_URL}/verifier-email/${token}`
  await emailChannel().send({
    to: user.email,
    event: 'account.verify_email',
    subject: 'Confirmez votre adresse e-mail — Bethel Card',
    text: [
      `Bonjour${user.firstName ? ` ${user.firstName}` : ''},`,
      '',
      'Votre page Bethel Card est déjà en ligne.',
      'Confirmez votre adresse pour sécuriser votre compte et recevoir les demandes de vos clients :',
      link,
      '',
      `Ce lien est valable ${TOKEN_TTL_HOURS} heures.`,
      "Vous n'êtes pas à l'origine de cette inscription ? Ignorez ce message.",
    ].join('\n'),
  })
  return 'sent'
}

/** Consomme un jeton ; renvoie l'identifiant de l'utilisateur vérifié, ou null. */
export async function consumeVerificationToken(token: string): Promise<string | null> {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null
  const { data, error } = await createServiceClient().rpc('consume_email_verification', {
    p_token_hash: hashToken(token),
  })
  if (error) throw new Error(`Vérification d'e-mail : ${error.message}`)
  return (data as string | null) ?? null
}
