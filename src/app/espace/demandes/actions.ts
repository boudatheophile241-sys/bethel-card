'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { requireOrgRole } from '@/lib/auth/guards'
import { isLeadStatus, leadErrorMessage } from '@/lib/leads/labels'
import { createClient } from '@/lib/supabase/server'

// Suivi des demandes (étape 5b). Le rôle est vérifié ici ; la base revérifie
// le rôle, l'appartenance de la demande et le droit lead_inbox de l'offre.

export type LeadActionState = { message?: string; ok?: boolean }

const id = z.uuid()

function done(leadId: string): LeadActionState {
  revalidatePath('/espace/demandes')
  revalidatePath(`/espace/demandes/${leadId}`)
  return { ok: true }
}

export async function setLeadStatus(leadId: string, _prev: LeadActionState, formData: FormData): Promise<LeadActionState> {
  await requireOrgRole(['owner', 'admin'])
  const status = formData.get('status')
  if (!id.safeParse(leadId).success || !isLeadStatus(status)) return { message: 'Statut invalide.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('set_lead_status', { p_lead: leadId, p_status: status })
  return error ? { message: leadErrorMessage(error) } : done(leadId)
}

export async function addLeadNote(leadId: string, _prev: LeadActionState, formData: FormData): Promise<LeadActionState> {
  await requireOrgRole(['owner', 'admin'])
  const body = z.string().trim().min(1, 'La note est vide.').max(2000, '2 000 caractères au plus.').safeParse(formData.get('body'))
  if (!id.safeParse(leadId).success) return { message: 'Demande introuvable.' }
  if (!body.success) return { message: body.error.issues[0].message }
  const supabase = await createClient()
  const { error } = await supabase.rpc('add_lead_note', { p_lead: leadId, p_body: body.data })
  return error ? { message: leadErrorMessage(error) } : done(leadId)
}

export async function assignLead(leadId: string, _prev: LeadActionState, formData: FormData): Promise<LeadActionState> {
  await requireOrgRole(['owner', 'admin'])
  const raw = formData.get('profile')
  const profile = raw === '' || raw === null ? null : id.safeParse(raw).success ? (raw as string) : undefined
  if (!id.safeParse(leadId).success || profile === undefined) return { message: 'Fiche invalide.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('assign_lead', { p_lead: leadId, p_profile: profile })
  return error ? { message: leadErrorMessage(error) } : done(leadId)
}

/** « Répondre sur WhatsApp » : enregistre la première réponse (arrête la relance). */
export async function markLeadResponded(leadId: string): Promise<void> {
  await requireOrgRole(['owner', 'admin'])
  if (!id.safeParse(leadId).success) return
  const supabase = await createClient()
  const { error } = await supabase.rpc('mark_lead_responded', { p_lead: leadId })
  if (!error) done(leadId)
}

export async function markLeadNotificationsRead(leadId: string): Promise<void> {
  await requireOrgRole(['owner', 'admin'])
  if (!id.safeParse(leadId).success) return
  const supabase = await createClient()
  await supabase.rpc('mark_lead_notifications_read', { p_lead: leadId })
}
