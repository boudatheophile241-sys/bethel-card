'use server'

import { headers } from 'next/headers'
import { clientIp, rateKey, underLimits } from '@/lib/leads/rate-limit'
import { verifyCaptcha } from '@/lib/leads/turnstile'
import { reportSchema } from '@/lib/moderation/labels'
import { normalizeSlug } from '@/lib/public/page-data'
import { createServiceClient } from '@/lib/supabase/service'
import { fieldErrors } from '@/lib/validation/schemas'

// Signalement d'une page (étape 6b). Mêmes contrôles que la demande de devis :
// champs, limitation de débit, captcha, puis submit_report, seule à écrire.
// L'entreprise signalée n'est jamais informée du signalement ni de son auteur.

export type ReportState = { message?: string; errors?: Record<string, string>; values?: Record<string, string>; sent?: boolean }

export async function submitReport(slugInput: string, _prev: ReportState, formData: FormData): Promise<ReportState> {
  const values = Object.fromEntries(['category', 'message', 'contact'].map((k) => [k, String(formData.get(k) ?? '').slice(0, 2000)]))
  const slug = normalizeSlug(slugInput)
  if (!slug) return { message: 'Cette page n’existe pas ou n’est plus en ligne.', values }
  const parsed = reportSchema.safeParse(values)
  if (!parsed.success) return { message: 'Vérifiez les champs signalés.', errors: fieldErrors(parsed.error), values }

  const service = createServiceClient()
  const ip = clientIp(await headers())
  const allowed = await underLimits(service, [
    { key: rateKey(`report:${slug}`, ip), max: 2, windowSeconds: 3600 },
    { key: rateKey('report-day', ip), max: 10, windowSeconds: 86400 },
  ]).catch(() => false)
  if (!allowed) return { message: 'Trop de signalements envoyés depuis cette connexion. Réessayez plus tard.', values }

  const captcha = await verifyCaptcha(formData.get('cf-turnstile-response'))
  if (!captcha.ok) {
    return {
      message:
        captcha.reason === 'missing'
          ? 'La vérification anti-robot n’est pas terminée. Attendez quelques secondes puis renvoyez.'
          : captcha.reason === 'rejected'
            ? 'La vérification anti-robot a échoué. Rechargez la page et réessayez.'
            : 'La vérification anti-robot est indisponible. Réessayez dans un instant.',
      values,
    }
  }

  const { error } = await service.rpc('submit_report', {
    p_slug: slug,
    p_category: parsed.data.category,
    p_message: parsed.data.message,
    p_contact: parsed.data.contact || null,
  })
  if (error) {
    return { message: error.message.includes('not_found') ? 'Cette page n’existe pas ou n’est plus en ligne.' : 'Votre signalement n’a pas pu être envoyé. Réessayez.', values }
  }
  return { sent: true }
}
