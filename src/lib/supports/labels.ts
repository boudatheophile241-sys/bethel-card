// Libellés des supports, partagés par l'espace client et la page admin.

export const SUPPORT_TYPES = [
  { value: 'card', label: 'Carte de visite' },
  { value: 'sign', label: 'Kakemono ou panneau' },
  { value: 'stand', label: 'Chevalet' },
  { value: 'badge', label: 'Badge' },
  { value: 'table', label: 'Support de table' },
  { value: 'vehicle', label: 'Véhicule' },
  { value: 'sticker', label: 'Autocollant' },
  { value: 'digital', label: 'QR code seul (sans objet)' },
] as const

export type SupportType = (typeof SUPPORT_TYPES)[number]['value']

export const TARGETS = [
  { value: 'organization_page', label: 'La page de l’entreprise' },
  { value: 'profile_page', label: 'La fiche d’un collaborateur' },
  { value: 'projects', label: 'Les réalisations' },
] as const

export type SupportTarget = (typeof TARGETS)[number]['value']

export function supportTypeLabel(type: string): string {
  return SUPPORT_TYPES.find((t) => t.value === type)?.label ?? 'Support'
}

export function targetLabel(kind: string, profileName?: string | null): string {
  if (kind === 'profile_page') return profileName ? `Fiche de ${profileName}` : 'Fiche d’un collaborateur'
  if (kind === 'projects') return 'Réalisations'
  return 'Page de l’entreprise'
}

const EVENTS: Record<string, string> = {
  created: 'Code créé par Bethel Digital',
  activated: 'Activé',
  retargeted: 'Destination changée',
  renamed: 'Renommé',
  disabled: 'Désactivé',
  enabled: 'Réactivé',
  transferred_org: 'Transféré à une autre entreprise',
  released: 'Libéré par Bethel Digital',
}

export function eventLabel(event: string): string {
  return EVENTS[event] ?? event
}

/** Erreurs de la base traduites pour l'utilisateur. */
export function supportErrorMessage(error: { code?: string; message: string } | null): string {
  const message = error?.message ?? ''
  if (message.includes('quota_exceeded:max_supports')) {
    return 'Votre offre ne permet pas d’activer un support de plus. Désactivez-en un ou passez à l’offre supérieure.'
  }
  if (message.includes('code_unavailable')) return 'Ce code n’existe pas ou il est déjà activé.'
  if (message.includes('invalid_target')) return 'Choisissez un collaborateur de votre entreprise.'
  if (message.includes('target_not_available')) return 'Cette destination n’est pas encore disponible.'
  if (error?.code === '42501') return 'Seul le propriétaire ou un administrateur de l’entreprise peut gérer les supports.'
  return 'L’enregistrement a échoué. Réessayez.'
}
