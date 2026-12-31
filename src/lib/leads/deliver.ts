import 'server-only'
import { emailChannel } from '@/lib/notifications/channel'
import { siteUrl } from '@/lib/public/page-data'
import { createServiceClient } from '@/lib/supabase/service'
import { leadEmail, teamEmail, type ClaimedNotification } from './email'

// Envoi des e-mails en attente (file notification_outbox, ADR 0001).
// Appelé juste après une demande et toutes les heures par la tâche planifiée.
// Une erreur laisse la ligne en attente : nouvelle tentative plus tard
// (5 au plus, délai croissant), jamais d'envoi présenté comme réussi.

export type DeliveryReport = { sent: number; retried: number; skipped: number }

export async function deliverNotifications(limit = 20): Promise<DeliveryReport> {
  const service = createServiceClient()
  const { data, error } = await service.rpc('claim_notifications', { p_limit: limit })
  if (error) throw new Error('File d’envoi indisponible.')
  const report: DeliveryReport = { sent: 0, retried: 0, skipped: 0 }

  for (const n of (data ?? []) as ClaimedNotification[]) {
    let status: 'sent' | 'retry' | 'skipped'
    let note: string | null = null
    if (n.anonymized) {
      status = 'skipped'
      note = 'demande effacée'
    } else {
      try {
        const email = n.lead_id ? leadEmail(n, siteUrl()) : teamEmail(n, siteUrl())
        const result = await emailChannel().send({ to: n.recipient, event: n.event, ...email })
        status = result.delivered ? 'sent' : 'skipped'
        if (!result.delivered) note = 'non envoyé (mode développement)'
      } catch (e) {
        status = 'retry'
        note = e instanceof Error ? e.message : 'erreur inconnue'
      }
    }
    await service.rpc('complete_notification', { p_id: n.id, p_status: status, p_error: note })
    report[status === 'sent' ? 'sent' : status === 'retry' ? 'retried' : 'skipped'] += 1
  }
  return report
}
