'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { z } from 'zod'
import { requireStaff } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { grantSchema, quoteSchema, revokeSchema, subscriptionErrorMessage } from '@/lib/subscriptions/labels'
import { fieldErrors } from '@/lib/validation/schemas'

// Activation manuelle des offres (étape 6a, ADR 0019). Les rôles et la double
// authentification sont vérifiés par la base (grant_subscription).

export type Quote = {
  kind: 'new' | 'extension' | 'upgrade'
  plan_code: string
  plan_name: string
  billing_period: 'monthly' | 'annual'
  period_count: number
  starts_at: string
  ends_at: string
  base_amount: number
  credit: number
  amount: number
  current_id: string | null
}

export type GrantState = { quote?: Quote; errors?: Record<string, string>; message?: string; done?: string }

function changed(org: string) {
  // La page publique passe en complète ou en minimale tout de suite.
  updateTag(`org:${org}`)
  revalidatePath(`/admin/entreprises/${org}`)
  revalidatePath('/admin/entreprises')
}

export async function quoteOrGrant(_prev: GrantState, formData: FormData): Promise<GrantState> {
  await requireStaff()
  const org = z.uuid().safeParse(formData.get('org'))
  if (!org.success) return { message: 'Requête invalide. Rechargez la page.' }
  const supabase = await createClient()

  // Étape 1 : aperçu (offre, période, durée).
  if (formData.get('step') !== 'confirm') {
    const parsed = quoteSchema.safeParse({ plan: formData.get('plan'), period: formData.get('period'), count: formData.get('count') })
    if (!parsed.success) return { errors: fieldErrors(parsed.error) }
    const { data, error } = await supabase.rpc('subscription_quote', {
      p_org: org.data,
      p_plan: parsed.data.plan,
      p_period: parsed.data.period,
      p_count: parsed.data.count,
    })
    if (error || !data) return { message: subscriptionErrorMessage(error?.message) }
    return { quote: data as Quote }
  }

  // Étape 2 : confirmation, avec l'échéance affichée à l'agent.
  const parsed = grantSchema.safeParse({
    plan: formData.get('plan'),
    period: formData.get('period'),
    count: formData.get('count'),
    method: formData.get('method') ?? '',
    amount: formData.get('amount') ?? '',
    reference: formData.get('reference') ?? '',
    note: formData.get('note') ?? '',
    expected_kind: formData.get('expected_kind') ?? '',
    expected_start: formData.get('expected_start') ?? '',
    expected_current: formData.get('expected_current') ?? '',
  })
  const quote = JSON.parse(String(formData.get('quote') ?? 'null')) as Quote | null
  if (!parsed.success) return { quote: quote ?? undefined, errors: fieldErrors(parsed.error) }
  const d = parsed.data
  const { data, error } = await supabase.rpc('grant_subscription', {
    p_org: org.data,
    p_plan: d.plan,
    p_period: d.period,
    p_count: d.count,
    p_method: d.method,
    p_amount_collected: d.method === 'offered' ? 0 : d.amount === '' ? null : Number(d.amount), // offert : rien d'encaissé
    p_reference: d.reference || null,
    p_note: d.note,
    p_expected_kind: d.expected_kind,
    p_expected_starts_at: d.expected_start,
    p_expected_current: d.expected_current || null,
  })
  if (error || !data) return { quote: quote ?? undefined, message: subscriptionErrorMessage(error?.message) }
  changed(org.data)
  return { done: (data as { ends_at: string }).ends_at }
}

export type RevokeState = { errors?: Record<string, string>; message?: string; done?: boolean }

export async function revokeGrant(_prev: RevokeState, formData: FormData): Promise<RevokeState> {
  await requireStaff()
  const org = z.uuid().safeParse(formData.get('org'))
  const parsed = revokeSchema.safeParse({ grant: formData.get('grant'), reason: formData.get('reason') ?? '' })
  if (!org.success) return { message: 'Requête invalide. Rechargez la page.' }
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const supabase = await createClient()
  const { error } = await supabase.rpc('revoke_subscription_grant', { p_grant: parsed.data.grant, p_reason: parsed.data.reason })
  if (error) return { message: subscriptionErrorMessage(error.message) }
  changed(org.data)
  return { done: true }
}
