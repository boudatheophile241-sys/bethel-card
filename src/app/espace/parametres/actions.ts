'use server'

import { revalidatePath } from 'next/cache'
import { accountErrorMessage, deletionSchema, retentionSchema } from '@/lib/account/settings'
import { requireOrgRole } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { fieldErrors } from '@/lib/validation/schemas'

export type SettingsState = { errors?: Record<string, string>; message?: string; success?: string }

export async function saveRetention(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const parsed = retentionSchema.safeParse({ months: formData.get('months') })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const supabase = await createClient()
  const { error } = await supabase.rpc('set_lead_retention', { p_org: membership.organizationId, p_months: parsed.data.months })
  if (error) return { message: accountErrorMessage(error.message) }
  revalidatePath('/espace', 'layout')
  return { success: 'Durée enregistrée.' }
}

export async function requestDeletion(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const membership = await requireOrgRole(['owner'])
  const parsed = deletionSchema.safeParse({ confirm: formData.get('confirm') ?? '' })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const supabase = await createClient()
  const { error } = await supabase.rpc('request_account_deletion', { p_org: membership.organizationId, p_confirm: parsed.data.confirm })
  if (error) return { message: accountErrorMessage(error.message) }
  revalidatePath('/espace', 'layout')
  return {}
}

export async function cancelDeletion(): Promise<SettingsState> {
  const membership = await requireOrgRole(['owner'])
  const supabase = await createClient()
  const { error } = await supabase.rpc('cancel_account_deletion', { p_org: membership.organizationId })
  if (error) return { message: accountErrorMessage(error.message) }
  revalidatePath('/espace', 'layout')
  return {}
}
