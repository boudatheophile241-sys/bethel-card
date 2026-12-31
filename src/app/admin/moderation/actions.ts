'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { after } from 'next/server'
import { z } from 'zod'
import { requireStaff } from '@/lib/auth/guards'
import { deliverNotifications } from '@/lib/leads/deliver'
import { moderationErrorMessage, moderationSchema, revertSchema, reviewSchema, withdrawSchema } from '@/lib/moderation/labels'
import { createClient } from '@/lib/supabase/server'
import { fieldErrors } from '@/lib/validation/schemas'

// Modération et badge (étape 6b, ADR 0021). Le rôle (modérateur ou
// super-administrateur) et la double authentification sont vérifiés par la base.

export type ActionState = { errors?: Record<string, string>; message?: string; done?: string }

function changed(org: string) {
  updateTag(`org:${org}`)
  revalidatePath('/admin', 'layout')
  revalidatePath('/espace', 'layout')
  // Client prévenu par e-mail après la réponse ; en cas d'échec, la tâche
  // horaire reprend l'envoi.
  after(() => deliverNotifications(20).catch(() => undefined))
}

export async function moderate(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireStaff()
  const parsed = moderationSchema.safeParse(Object.fromEntries(['org', 'level', 'target', 'reason', 'report', 'flag'].map((k) => [k, formData.get(k) ?? ''])))
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const d = parsed.data
  const [kind, id] = d.level === 'hide_content' ? [d.target.slice(0, d.target.indexOf(':')), d.target.slice(d.target.indexOf(':') + 1)] : [null, null]
  const supabase = await createClient()
  const { error } = await supabase.rpc('moderate_organization', {
    p_org: d.org, p_level: d.level, p_reason: d.reason, p_target_kind: kind, p_target_id: id, p_report: d.report, p_flag: d.flag,
  })
  if (error) return { message: moderationErrorMessage(error.message) }
  changed(d.org)
  return { done: 'Mesure enregistrée. Le client la voit dans son espace.' }
}

export async function revertModeration(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireStaff()
  const parsed = revertSchema.safeParse({ action: formData.get('action'), reason: formData.get('reason') ?? '' })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('revert_moderation', { p_action: parsed.data.action, p_reason: parsed.data.reason })
  if (error) return { message: moderationErrorMessage(error.message) }
  changed(data as string)
  return { done: 'Mesure annulée.' }
}

export async function dismissSignal(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireStaff()
  const parsed = z.object({ kind: z.enum(['report', 'flag']), id: z.uuid() }).safeParse({ kind: formData.get('kind'), id: formData.get('id') })
  if (!parsed.success) return { message: 'Requête invalide. Rechargez la page.' }
  const supabase = await createClient()
  const { error } = await supabase.rpc('dismiss_signal', { p_kind: parsed.data.kind, p_id: parsed.data.id })
  if (error) return { message: moderationErrorMessage(error.message) }
  revalidatePath('/admin', 'layout')
  return { done: 'Classé sans suite.' }
}

export async function reviewVerification(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireStaff()
  const parsed = reviewSchema.safeParse({ request: formData.get('request'), decision: formData.get('decision'), reason: formData.get('reason') ?? '' })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const approve = parsed.data.decision === 'approve'
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('review_verification', { p_request: parsed.data.request, p_approve: approve, p_reason: parsed.data.reason || null })
  if (error) return { message: moderationErrorMessage(error.message) }
  changed(data as string)
  return { done: approve ? 'Badge accordé.' : 'Demande refusée.' }
}

export async function withdrawVerification(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireStaff()
  const parsed = withdrawSchema.safeParse({ org: formData.get('org'), reason: formData.get('reason') ?? '' })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const supabase = await createClient()
  const { error } = await supabase.rpc('withdraw_verification', { p_org: parsed.data.org, p_reason: parsed.data.reason })
  if (error) return { message: moderationErrorMessage(error.message) }
  changed(parsed.data.org)
  return { done: 'Badge retiré.' }
}
