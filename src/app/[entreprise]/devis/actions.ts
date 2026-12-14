'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { deliverNotifications } from '@/lib/leads/deliver'
import { leadFormSchema } from '@/lib/leads/schema'
import { clientIp, rateKey, underLimits } from '@/lib/leads/rate-limit'
import { verifyCaptcha } from '@/lib/leads/turnstile'
import { normalizeSlug } from '@/lib/public/page-data'
import { createServiceClient } from '@/lib/supabase/service'
import { fieldErrors } from '@/lib/validation/schemas'

// Envoi d'une demande de devis (étape 5a). Ordre des contrôles :
// 1. validation des champs (Zod) ; 2. limitation de débit (empreinte de l'IP) ;
// 3. captcha Turnstile ; 4. fonction submit_lead (droit lead_form, adresse du
// propriétaire confirmée, service publié, consentement), seule à écrire.

const FIELDS = ['name', 'whatsapp', 'email', 'locality', 'service', 'message'] as const

export type LeadFormState = {
  message?: string
  errors?: Record<string, string>
  values?: Partial<Record<(typeof FIELDS)[number], string>>
  sent?: { whatsapp: string | null; serviceTitle: string | null; name: string }
}

const REFUSALS: Record<string, string> = {
  not_found: 'Cette entreprise n’existe pas ou n’est plus en ligne.',
  not_accepting: 'Cette entreprise ne reçoit pas de demandes en ligne pour le moment. Contactez-la sur WhatsApp ou par téléphone.',
  invalid_service: 'Ce service n’est plus proposé. Choisissez-en un autre.',
  consent_required: 'Cochez la case pour que votre demande puisse être transmise.',
}

export async function submitLead(slugInput: string, _prev: LeadFormState, formData: FormData): Promise<LeadFormState> {
  const values = Object.fromEntries(FIELDS.map((k) => [k, String(formData.get(k) ?? '').slice(0, 2000)]))
  const slug = normalizeSlug(slugInput)
  if (!slug) return { message: REFUSALS.not_found, values }

  const parsed = leadFormSchema.safeParse({
    ...values,
    consent: formData.get('consent') ?? undefined,
    via: formData.get('via') ?? undefined,
    n: formData.get('n') ?? undefined,
  })
  if (!parsed.success) {
    return { message: 'Vérifiez les champs signalés.', errors: fieldErrors(parsed.error), values }
  }

  const service = createServiceClient()
  const ip = clientIp(await headers())
  const allowed = await underLimits(service, [
    // Par visiteur et par entreprise : 3 demandes en 10 minutes, 10 par jour.
    { key: rateKey(`lead:${slug}`, ip), max: 3, windowSeconds: 600 },
    { key: rateKey('lead-day', ip), max: 10, windowSeconds: 86400 },
  ]).catch(() => false)
  if (!allowed) {
    return { message: 'Trop de demandes envoyées depuis cette connexion. Réessayez plus tard ou écrivez sur WhatsApp.', values }
  }

  const captcha = await verifyCaptcha(formData.get('cf-turnstile-response'))
  if (!captcha.ok) {
    const message =
      captcha.reason === 'missing'
        ? 'La vérification anti-robot n’est pas terminée. Attendez quelques secondes puis renvoyez. Elle demande que JavaScript soit activé.'
        : captcha.reason === 'rejected'
          ? 'La vérification anti-robot a échoué. Rechargez la page et réessayez.'
          : 'La vérification anti-robot est indisponible. Réessayez dans un instant ou écrivez sur WhatsApp.'
    return { message, values }
  }

  const d = parsed.data
  const { data, error } = await service.rpc('submit_lead', {
    p_slug: slug,
    p_service: d.service ?? null,
    p_support_code: d.via ?? null,
    p_name: d.name,
    p_whatsapp: d.whatsapp,
    p_email: d.email ?? null,
    p_locality: d.locality ?? null,
    p_message: d.message,
    p_consent: true,
    p_channel: d.via ? (d.n === '1' ? 'nfc' : 'qr') : null,
  })
  if (error) {
    const code = /^(\w+)/.exec(error.message)?.[1] ?? ''
    return { message: REFUSALS[code] ?? 'Votre demande n’a pas pu être envoyée. Réessayez.', values }
  }
  const result = data as { whatsapp: string | null; service_title: string | null }
  // Les e-mails partent après la réponse au visiteur ; en cas d'échec, la
  // tâche planifiée horaire les reprend.
  after(() => deliverNotifications(20).catch(() => undefined))
  return { sent: { whatsapp: result.whatsapp, serviceTitle: result.service_title, name: d.name } }
}
