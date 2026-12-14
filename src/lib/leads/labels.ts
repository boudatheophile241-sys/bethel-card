// Statuts des demandes : libellés et couleurs de la charte (CLAUDE.md § 5).

export const LEAD_STATUSES = ['new', 'to_contact', 'in_progress', 'converted', 'lost', 'archived'] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]

export const STATUS_LABELS: Record<LeadStatus, string> = {
  new: 'Nouveau',
  to_contact: 'À contacter',
  in_progress: 'En cours',
  converted: 'Converti',
  lost: 'Perdu',
  archived: 'Archivé',
}

export const STATUS_CLASSES: Record<LeadStatus, string> = {
  new: 'bg-[#FFF4DF] text-[#8A4B00]',
  to_contact: 'bg-[#E8F1FB] text-[#1D4F86]',
  in_progress: 'bg-[#EFEAFB] text-[#4B3A7A]',
  converted: 'bg-[#DDEFE5] text-[#0E5C3D]',
  lost: 'bg-[#FDECEA] text-[#B42318]',
  archived: 'bg-[#EEF1F0] text-[#3D4A44]',
}

export const isLeadStatus = (v: unknown): v is LeadStatus => typeof v === 'string' && (LEAD_STATUSES as readonly string[]).includes(v)

export type InboxLevel = 'full' | 'simple' | 'readonly'
export const inboxLevel = (v: unknown): InboxLevel => (v === 'full' || v === 'simple' ? v : 'readonly')

/** Messages des refus de la base, pour l'espace client. */
export function leadErrorMessage(error: { message: string } | null): string {
  const m = error?.message ?? ''
  if (m.includes('entitlement_required:lead_inbox')) return 'Votre offre ne permet pas cette action sur les demandes.'
  if (m.includes('entitlement_required:lead_reassign')) return 'La réattribution des demandes est incluse à partir de l’offre Business.'
  if (m.includes('invalid_profile')) return 'Cette fiche n’existe plus ou est désactivée.'
  if (m.includes('anonymized')) return 'Cette demande a été effacée à la fin de sa durée de conservation.'
  if (m.includes('not_found')) return 'Demande introuvable.'
  return 'L’enregistrement a échoué. Réessayez.'
}

/** Cellule CSV sûre : guillemets doublés, et pas de formule interprétée par le tableur. */
export function csvCell(value: string | null | undefined): string {
  let v = (value ?? '').replace(/\r\n?/g, '\n')
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`
  return `"${v.replace(/"/g, '""')}"`
}
