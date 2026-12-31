import { timingSafeEqual } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { purgeErasedFiles } from '@/lib/account/purge'
import { deliverNotifications } from '@/lib/leads/deliver'

// Appelée toutes les heures par la tâche planifiée de Supabase (pg_cron et
// pg_net) avec le secret partagé CRON_SECRET. Envoie les e-mails en attente et
// retire du stockage les fichiers des comptes supprimés.

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET
  const given = request.headers.get('authorization')?.replace(/^Bearer /, '') ?? ''
  if (!secret || secret.length < 32) return false
  const a = Buffer.from(given)
  const b = Buffer.from(secret)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) return NextResponse.json({ error: 'non autorisé' }, { status: 401 })
  // Un échec du nettoyage ne doit pas bloquer les e-mails : il sera retenté.
  const filesRemoved = await purgeErasedFiles().catch(() => 0)
  let total = { sent: 0, retried: 0, skipped: 0 }
  // Plusieurs lots au plus, pour rester dans la durée d'une fonction Vercel.
  for (let i = 0; i < 5; i++) {
    const r = await deliverNotifications(50)
    total = { sent: total.sent + r.sent, retried: total.retried + r.retried, skipped: total.skipped + r.skipped }
    if (r.sent + r.retried + r.skipped < 50) break
  }
  return NextResponse.json({ ...total, filesRemoved })
}
