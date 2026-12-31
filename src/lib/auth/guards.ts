import 'server-only'
import { io } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Couche d'accès : toutes les vérifications d'identité et de rôle côté serveur
// passent par ici. La RLS reste la protection finale ; ces gardes évitent
// d'afficher ou de tenter ce qui sera refusé, et redirigent proprement.

export type CurrentUser = {
  id: string
  email: string
  aal: 'aal1' | 'aal2'
}

export type StaffRole = 'super_admin' | 'operations' | 'moderator' | 'support'

export type OrgRole = 'owner' | 'admin' | 'editor' | 'member'

export type Membership = {
  organizationId: string
  role: OrgRole
  organization: { id: string; name: string; slug: string; status: string }
}

/** Utilisateur connecté, ou null. getClaims() vérifie la signature du jeton. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  // Le client Supabase et getClaims() lisent l'heure courante (expiration du
  // jeton) : io() indique à Next.js (Cache Components) que ce calcul se fait à
  // la requête, jamais au pré-rendu.
  await io()
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  if (error || !data?.claims?.sub) return null
  const claims = data.claims
  return {
    id: claims.sub,
    email: typeof claims.email === 'string' ? claims.email : '',
    aal: claims.aal === 'aal2' ? 'aal2' : 'aal1',
  }
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser()
  if (!user) redirect('/connexion')
  return user
}

/** Organisations actives de l'utilisateur (lecture soumise à la RLS). */
export async function listMemberships(): Promise<Membership[]> {
  const user = await requireUser()
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('organization_members')
    .select('organization_id, role, organizations!inner(id, name, slug, status, deleted_at)')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .is('organizations.deleted_at', null)
  if (error) throw new Error(`Lecture des organisations impossible : ${error.message}`)
  return (data ?? []).map((row) => {
    const org = row.organizations as unknown as Membership['organization']
    return { organizationId: row.organization_id as string, role: row.role as OrgRole, organization: org }
  })
}

/**
 * Organisation courante : la dernière utilisée si l'utilisateur en est toujours
 * membre, sinon la première. Sans organisation : inscription guidée.
 */
export async function requireCurrentMembership(): Promise<Membership> {
  const user = await requireUser()
  const memberships = await listMemberships()
  if (memberships.length === 0) redirect('/bienvenue')

  const supabase = await createClient()
  const { data } = await supabase
    .from('user_accounts')
    .select('last_active_org_id')
    .eq('id', user.id)
    .maybeSingle()
  const preferred = memberships.find((m) => m.organizationId === data?.last_active_org_id)
  return preferred ?? memberships[0]
}

/** Exige un rôle dans l'organisation courante ; à appeler dans chaque action sensible. */
export async function requireOrgRole(roles: OrgRole[]): Promise<Membership> {
  const membership = await requireCurrentMembership()
  if (!roles.includes(membership.role)) {
    throw new Error('Action réservée à un autre rôle dans votre organisation.')
  }
  return membership
}

/** Le staff Bethel Digital doit avoir activé la double authentification (ADR 0008). */
export async function requireStaff(): Promise<CurrentUser & { role: StaffRole }> {
  const user = await requireUser()
  if (user.aal !== 'aal2') redirect('/admin/double-authentification')
  const supabase = await createClient()
  const { data } = await supabase.from('staff_members').select('role').eq('user_id', user.id).maybeSingle()
  if (!data) redirect('/espace')
  return { ...user, role: data.role as StaffRole }
}
