'use server'

import { revalidatePath } from 'next/cache'
import { requireOrgRole } from '@/lib/auth/guards'
import { consoleErrorMessage, supportAccessSchema } from '@/lib/console/labels'
import { createClient } from '@/lib/supabase/server'
import { fieldErrors } from '@/lib/validation/schemas'

// Mode support (étape 6c, ADR 0007) : c'est le client qui ouvre et ferme.

export type AccessState = { errors?: Record<string, string>; message?: string }

export async function openAccess(_prev: AccessState, formData: FormData): Promise<AccessState> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const parsed = supportAccessSchema.safeParse({ reason: formData.get('reason') ?? '' })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const supabase = await createClient()
  const { error } = await supabase.rpc('open_support_access', { p_org: membership.organizationId, p_reason: parsed.data.reason })
  if (error) return { message: consoleErrorMessage(error.message) }
  revalidatePath('/espace', 'layout')
  return {}
}

export async function closeAccess(): Promise<AccessState> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const supabase = await createClient()
  const { error } = await supabase.rpc('close_support_access', { p_org: membership.organizationId })
  if (error) return { message: consoleErrorMessage(error.message) }
  revalidatePath('/espace', 'layout')
  return {}
}
