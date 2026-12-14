import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { clientIp, rateKey, underLimits } from '@/lib/leads/rate-limit'
import { CLIENT_EVENTS, deviceClass, isBot } from '@/lib/stats/classify'
import { createServiceClient } from '@/lib/supabase/service'

// Réception des mesures de la page publique (étape 5c). Robots, aperçus de
// liens et préchargements sont écartés ici, avant toute écriture. Rien n'est
// gardé de la requête : ni adresse IP, ni agent utilisateur complet.
// Réponse toujours vide (204) : la page n'a rien à savoir.

const bodySchema = z.object({
  slug: z.string().min(1).max(60),
  member: z.string().min(1).max(60).optional().nullable(),
  event: z.enum(CLIENT_EVENTS),
  channel: z.enum(['qr', 'nfc', 'link', 'direct']),
  via: z.string().regex(/^[A-Za-z0-9]{4,12}$/).optional().nullable(),
  target: z.string().max(80).optional().nullable(),
  referrer: z
    .string()
    .max(253)
    .regex(/^[a-z0-9.-]+$/i)
    .optional()
    .nullable(),
  token: z.uuid(),
})

const empty = () => new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

export async function POST(request: NextRequest) {
  const ua = request.headers.get('user-agent')
  const purpose = `${request.headers.get('sec-purpose') ?? ''} ${request.headers.get('purpose') ?? ''}`
  if (isBot(ua) || /prefetch|prerender/i.test(purpose)) return empty()

  let parsed
  try {
    parsed = bodySchema.safeParse(JSON.parse(await request.text()))
  } catch {
    return empty()
  }
  if (!parsed.success) return empty()
  const d = parsed.data

  const service = createServiceClient()
  const ok = await underLimits(service, [{ key: rateKey('stats', clientIp(request.headers)), max: 300, windowSeconds: 600 }]).catch(() => false)
  if (!ok) return empty()

  await service.rpc('record_page_event', {
    p_slug: d.slug,
    p_member_slug: d.member ?? null,
    p_event: d.event,
    p_channel: d.channel,
    p_support_code: d.via ?? null,
    p_target: d.target ?? null,
    p_device: deviceClass(ua ?? ''),
    p_referrer_host: d.channel === 'link' ? (d.referrer ?? null) : null,
    p_token: d.token,
  })
  return empty()
}
