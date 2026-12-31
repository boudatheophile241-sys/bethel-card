import { z } from 'zod'
import { LEVEL_LABELS } from '@/lib/moderation/labels'
import { METHOD_LABELS, PLAN_NAMES } from '@/lib/subscriptions/labels'

// Pilotage (étape 6c, ADR 0022) : libellés et schémas. La base revérifie tout.

export const STAFF_ROLES = [
  ['super_admin', 'Super-administrateur', 'tout, y compris l’équipe et le journal'],
  ['operations', 'Opérations', 'offres et lots de supports'],
  ['moderator', 'Modérateur', 'signalements, mesures et badges'],
  ['support', 'Support client', 'aide aux clients, mode support'],
] as const
export const ROLE_LABELS: Record<string, string> = Object.fromEntries(STAFF_ROLES.map(([v, label]) => [v, label]))

export const AUDIT_CATEGORIES = [
  ['subscription', 'Offres'],
  ['moderation', 'Modération'],
  ['verification', 'Badges'],
  ['support_mode', 'Mode support'],
  ['staff', 'Équipe'],
  ['page', 'Publications'],
  ['content', 'Contenus'],
  ['support', 'QR et cartes'],
  ['lead', 'Exports de demandes'],
] as const

const ACTIONS: Record<string, string> = {
  'subscription.granted': 'Offre activée ou prolongée',
  'subscription.grant_revoked': 'Activation annulée',
  'moderation.warn': 'Avertissement',
  'moderation.hide_content': 'Contenu masqué',
  'moderation.suspend': 'Page suspendue',
  'moderation.delete': 'Page supprimée',
  'moderation.reverted': 'Mesure annulée',
  'moderation.dismissed': 'Signalement classé sans suite',
  'verification.requested': 'Badge demandé',
  'verification.approved': 'Badge accordé',
  'verification.rejected': 'Badge refusé',
  'verification.withdrawn': 'Badge retiré',
  'support_mode.opened': 'Accès aux demandes ouvert par le client',
  'support_mode.closed': 'Accès aux demandes fermé par le client',
  'support_mode.leads_listed': 'Liste des demandes lue',
  'support_mode.lead_viewed': 'Demande lue',
  'staff.granted': 'Agent ajouté',
  'staff.updated': 'Accès d’un agent modifié',
  'page.published': 'Page publiée',
  'content.published': 'Contenu publié',
  'content.unpublished': 'Contenu retiré de la page',
  'content.deleted': 'Contenu supprimé',
  'support.activated': 'Support activé',
  'support.retargeted': 'Destination d’un support changée',
  'support.enabled': 'Support réactivé',
  'support.disabled': 'Support désactivé',
  'support.batch_created': 'Lot de supports créé',
  'lead.exported': 'Demandes exportées',
  'organization.created': 'Entreprise créée',
  'organization.retention_changed': 'Durée de conservation changée',
  'organization.data_exported': 'Données exportées',
  'organization.deletion_requested': 'Suppression du compte demandée',
  'organization.deletion_canceled': 'Suppression du compte annulée',
  'organization.erased': 'Compte supprimé',
}
export const auditLabel = (action: string) => ACTIONS[action] ?? action

const TABLES: Record<string, string> = { services: 'service', products: 'produit', projects: 'réalisation', member_profiles: 'fiche', departments: 'département' }

/** Détail court d'une ligne du journal ; rien si la donnée n'a pas de sens pour un lecteur. */
export function auditDetail(entry: { action: string; target_table: string | null; metadata: Record<string, unknown> }): string {
  const m = entry.metadata
  const parts: string[] = []
  if (typeof m.plan === 'string') parts.push(PLAN_NAMES[m.plan] ?? m.plan)
  if (typeof m.amount_collected === 'number') parts.push(`${new Intl.NumberFormat('fr-FR').format(m.amount_collected).replace(/\s/g, ' ')} FCFA`)
  if (typeof m.method === 'string') parts.push(METHOD_LABELS[m.method] ?? m.method)
  if (typeof m.level === 'string') parts.push(LEVEL_LABELS[m.level] ?? m.level)
  if (typeof m.role === 'string') parts.push(ROLE_LABELS[m.role] ?? m.role)
  if (m.active === false) parts.push('accès retiré')
  if (m.active === true && m.active_before === false) parts.push('accès rétabli')
  if (typeof m.code === 'string') parts.push(m.code)
  if (typeof m.version === 'number') parts.push(`version ${m.version}`)
  if (typeof m.count === 'number' && !entry.action.startsWith('subscription.')) parts.push(`${m.count} demande(s)`)
  if (typeof m.reason === 'string') parts.push(`« ${m.reason} »`)
  if (entry.action.startsWith('content.') && entry.target_table) parts.push(TABLES[entry.target_table] ?? entry.target_table)
  return parts.join(' · ')
}

export const PERIODS = [7, 30, 90, 365] as const
export function period(raw: unknown): number {
  const n = Number(raw)
  return PERIODS.includes(n as (typeof PERIODS)[number]) ? n : 30
}

const role = z.enum(STAFF_ROLES.map(([v]) => v) as [string, ...string[]], { message: 'Choisissez un rôle.' })
export const addStaffSchema = z.object({ email: z.email('Adresse e-mail invalide.').max(254), role })
export const updateStaffSchema = z.object({ user: z.uuid(), role, active: z.enum(['oui', 'non']).transform((v) => v === 'oui') })
export const supportAccessSchema = z.object({
  reason: z.string().trim().min(5, 'Expliquez votre besoin en quelques mots.').max(500, '500 caractères au plus.'),
})

const ERRORS: [string, string][] = [
  ['account_not_found', 'Aucun compte confirmé avec cette adresse. La personne doit d’abord créer son compte et confirmer son e-mail.'],
  ['already_member', 'Cette personne fait déjà partie de l’équipe.'],
  ['own_access', 'Vous ne pouvez pas modifier votre propre accès.'],
  ['already_open', 'Un accès est déjà ouvert. Rechargez la page.'],
  ['no_support_session', 'Le client n’a pas ouvert l’accès, ou il est terminé.'],
  ['forbidden', 'Votre rôle ne permet pas cette action.'],
  ['not_found', 'Introuvable. Rechargez la page.'],
]
export function consoleErrorMessage(message: string | undefined): string {
  return ERRORS.find(([code]) => message?.includes(code))?.[1] ?? 'L’opération n’a pas abouti. Réessayez.'
}
