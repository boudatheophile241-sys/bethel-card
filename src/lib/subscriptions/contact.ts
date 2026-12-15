import 'server-only'

/**
 * Numéro WhatsApp de Bethel Digital pour les renouvellements (variable
 * BETHEL_WHATSAPP, au format international). Absent ou invalide : null, et la
 * page affiche le texte sans bouton.
 */
export function bethelWhatsapp(): string | null {
  const value = process.env.BETHEL_WHATSAPP?.trim()
  return value && /^\+[1-9]\d{7,14}$/.test(value) ? value : null
}
