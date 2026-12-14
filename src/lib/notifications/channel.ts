import 'server-only'

// Couche « canal de notification » (ADR 0001).
// Le code métier décrit un message ; un canal sait le délivrer. Canaux MVP :
// e-mail et notification dans l'application. Le canal WhatsApp (API WhatsApp
// Business) se branchera ici sans modifier le code métier.

export type EmailMessage = {
  to: string
  subject: string
  text: string
  /** Événement métier, pour la traçabilité (ex. « account.verify_email »). */
  event: string
  /** Adresse de réponse (facultative). */
  replyTo?: string
}

export interface EmailChannel {
  readonly name: string
  send(message: EmailMessage): Promise<{ delivered: boolean }>
}

/**
 * Développement uniquement : écrit l'e-mail dans le terminal du serveur au lieu
 * de l'envoyer. Ce n'est PAS un envoi réel.
 */
class DevelopmentLogEmailChannel implements EmailChannel {
  readonly name = 'journal-de-developpement'
  async send(message: EmailMessage) {
    console.info(
      [
        '',
        '──── E-mail NON envoyé (mode développement) ────',
        `À : ${message.to}`,
        `Objet : ${message.subject}`,
        '',
        message.text,
        '────────────────────────────────────────────────',
      ].join('\n'),
    )
    return { delivered: false }
  }
}

/**
 * Resend (https://resend.com) : envoi réel. L'adresse d'expédition doit
 * appartenir à un domaine vérifié dans Resend (bethelcard.com, décision du
 * 2026-12-14). Texte brut uniquement : aucun HTML n'est construit à partir des
 * saisies des visiteurs.
 */
class ResendEmailChannel implements EmailChannel {
  readonly name = 'resend'
  constructor(
    private readonly apiKey: string,
    private readonly from: string,
  ) {}
  async send(message: EmailMessage) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
        tags: [{ name: 'evenement', value: message.event.replace(/[^A-Za-z0-9_-]/g, '_') }],
      }),
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    })
    if (!response.ok) {
      // Le corps de la réponse peut citer l'adresse : on ne garde que le code.
      throw new Error(`Resend a refusé l'envoi (HTTP ${response.status}).`)
    }
    return { delivered: true }
  }
}

export function emailChannel(): EmailChannel {
  const apiKey = process.env.RESEND_API_KEY
  if (apiKey) return new ResendEmailChannel(apiKey, process.env.EMAIL_FROM ?? 'Bethel Card <demandes@bethelcard.com>')
  if (process.env.NODE_ENV !== 'production') return new DevelopmentLogEmailChannel()
  // En production, on refuse de faire semblant d'envoyer.
  throw new Error("Aucun fournisseur d'e-mail n'est configuré pour la production (RESEND_API_KEY).")
}
