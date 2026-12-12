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

export function emailChannel(): EmailChannel {
  if (process.env.NODE_ENV !== 'production') return new DevelopmentLogEmailChannel()
  // Le fournisseur réel (Resend ou équivalent) sera branché avant la mise en ligne.
  // En production, on refuse de faire semblant d'envoyer.
  throw new Error("Aucun fournisseur d'e-mail n'est configuré pour la production.")
}
