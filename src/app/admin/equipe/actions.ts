'use server'

import { revalidatePath } from 'next/cache'
import { requireStaff } from '@/lib/auth/guards'
import { addStaffSchema, consoleErrorMessage, updateStaffSchema } from '@/lib/console/labels'
import { createClient } from '@/lib/supabase/server'
import { fieldErrors } from '@/lib/validation/schemas'

// Équipe Bethel Digital (étape 6c). La base exige un super-administrateur avec
// double authentification et refuse de modifier son propre accès.

export type TeamState = { errors?: Record<string, string>; message?: string; done?: string }

export async function addStaff(_prev: TeamState, formData: FormData): Promise<TeamState> {
  await requireStaff()
  const parsed = addStaffSchema.safeParse({ email: String(formData.get('email') ?? '').trim(), role: formData.get('role') })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const supabase = await createClient()
  const { error } = await supabase.rpc('add_staff_member', { p_email: parsed.data.email, p_role: parsed.data.role })
  if (error) return { message: consoleErrorMessage(error.message) }
  revalidatePath('/admin/equipe')
  return { done: 'Personne ajoutée. Elle installera la double authentification à sa première ouverture de la console.' }
}

export async function updateStaff(_prev: TeamState, formData: FormData): Promise<TeamState> {
  await requireStaff()
  const parsed = updateStaffSchema.safeParse({ user: formData.get('user'), role: formData.get('role'), active: formData.get('active') })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }
  const supabase = await createClient()
  const { error } = await supabase.rpc('update_staff_member', { p_user: parsed.data.user, p_role: parsed.data.role, p_active: parsed.data.active })
  if (error) return { message: consoleErrorMessage(error.message) }
  revalidatePath('/admin/equipe')
  return { done: 'Accès enregistré.' }
}
