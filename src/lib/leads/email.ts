import { formatPhone, whatsappLink } from '@/lib/public/links'

// Texte des e-mails de demande (étape 5b). Texte brut : les saisies du visiteur
// ne sont jamais interprétées comme du HTML.

/** Message de l'équipe (modération, badge) : sujet et texte préparés par la base. */
export function teamEmail(n: Pick<ClaimedNotification, 'subject' | 'body'>, site: string) {
  return {
    subject: oneLine(n.subject ?? 'Message de Bethel Card'),
    text: [n.body ?? '', '', `Votre espace : ${site}/espace/verification`, '', '—', 'Bethel Card, un service de Bethel Digital.'].join('\n'),
  }
}

export type ClaimedNotification = {
  id: string
  event: 'lead.received' | 'lead.reminder_24h' | 'moderation.action' | 'moderation.reverted' | 'verification.reviewed'
  recipient: string
  attempts: number
  org_name: string
  org_slug: string
  service_title: string | null
  lead_id: string | null
  lead_name: string | null
  lead_whatsapp: string | null
  lead_email: string | null
  lead_locality: string | null
  lead_message: string | null
  lead_created_at: string | null
  anonymized: boolean
  subject?: string | null
  body?: string | null
}

/** Une ligne d'en-tête ne doit jamais contenir de retour à la ligne. */
const oneLine = (v: string) => v.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120)

export function leadEmail(n: ClaimedNotification, site: string) {
  const reminder = n.event === 'lead.reminder_24h'
  const service = n.service_title ? oneLine(n.service_title) : null
  const subject = reminder
    ? `Relance : une demande attend votre réponse depuis 24 h${service ? ` (${service})` : ''}`
    : `Nouvelle demande de devis${service ? ` : ${service}` : ''}`
  const reply = n.lead_whatsapp
    ? whatsappLink(n.lead_whatsapp, `Bonjour ${n.lead_name ?? ''}, ${n.org_name} vous répond au sujet de votre demande de devis.`.replace(/ ,/, ','))
    : null
  const received = new Date(n.lead_created_at ?? Date.now()).toLocaleString('fr-FR', { timeZone: 'Africa/Ouagadougou', dateStyle: 'long', timeStyle: 'short' })
  const lines = [
    reminder
      ? `Cette demande reçue par ${n.org_name} le ${received} n'a pas encore de réponse.`
      : `${n.org_name} a reçu une demande de devis le ${received}.`,
    '',
    `Nom : ${n.lead_name ?? ''}`,
    n.lead_whatsapp ? `WhatsApp : ${formatPhone(n.lead_whatsapp)}` : null,
    n.lead_email ? `E-mail : ${n.lead_email}` : null,
    n.lead_locality ? `Localité : ${n.lead_locality}` : null,
    service ? `Service : ${service}` : null,
    '',
    'Message :',
    n.lead_message ?? '',
    '',
    reply ? `Répondre sur WhatsApp : ${reply}` : null,
    `Voir la demande : ${site}/espace/demandes/${n.lead_id}`,
    '',
    '—',
    'Bethel Card, un service de Bethel Digital.',
    'Vous recevez ce message parce que vous gérez cette entreprise sur Bethel Card.',
  ]
  return {
    subject,
    text: lines.filter((l): l is string => l !== null).join('\n'),
    // Répondre à l'e-mail écrit directement au client, s'il a laissé une adresse.
    replyTo: n.lead_email ?? undefined,
  }
}
