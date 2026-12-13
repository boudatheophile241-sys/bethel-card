'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type { FormState } from '@/app/espace/contenu/form-kit'
import { requireOrgRole } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { normalizeSupportCode } from '@/lib/supports/code'
import { supportErrorMessage } from '@/lib/supports/labels'
import { supportFormSchema } from '@/lib/supports/schemas'
import { fieldErrors } from '@/lib/validation/schemas'

// Supports (étape 3b, ADR 0015). Chaque action vérifie le rôle côté serveur,
// valide les données, puis appelle une fonction de la base qui revérifie les
// droits et les quotas et écrit l'historique.

function values(formData: FormData) {
  const get = (k: string) => (typeof formData.get(k) === 'string' ? (formData.get(k) as string) : '')
  return { label: get('label'), target_kind: get('target_kind'), target_profile_id: get('target_profile_id') }
}

export async function activateSupport(_prev: FormState, formData: FormData): Promise<FormState> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const code = normalizeSupportCode(String(formData.get('code') ?? ''))
  if (!code) return { message: 'Ce code n’est pas valide.' }
  const parsed = supportFormSchema.safeParse(values(formData))
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('activate_support', {
    p_code: code,
    p_org: membership.organizationId,
    p_label: parsed.data.label,
    p_target: parsed.data.target_kind,
    p_profile: parsed.data.target_profile_id,
  })
  if (error || !data) return { message: supportErrorMessage(error) }

  revalidatePath('/espace/supports')
  redirect(`/espace/supports/${data as string}?message=active`)
}

export async function updateSupport(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireOrgRole(['owner', 'admin'])
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) return { message: 'Requête invalide.' }
  const parsed = supportFormSchema.safeParse(values(formData))
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }

  const supabase = await createClient()
  const { error } = await supabase.rpc('update_support', {
    p_support: id.data,
    p_label: parsed.data.label,
    p_target: parsed.data.target_kind,
    p_profile: parsed.data.target_profile_id,
  })
  if (error) return { message: supportErrorMessage(error) }

  revalidatePath('/espace/supports')
  redirect(`/espace/supports/${id.data}?message=enregistre`)
}

export async function setSupportActive(formData: FormData): Promise<void> {
  await requireOrgRole(['owner', 'admin'])
  const id = z.uuid().safeParse(formData.get('id'))
  if (!id.success) redirect('/espace/supports')
  const active = formData.get('active') === '1'

  const supabase = await createClient()
  const { error } = await supabase.rpc('set_support_active', { p_support: id.data, p_active: active })
  revalidatePath('/espace/supports')
  if (error) {
    redirect(`/espace/supports/${id.data}?erreur=${error.message.includes('quota_exceeded') ? 'quota' : 'echec'}`)
  }
  redirect(`/espace/supports/${id.data}?message=${active ? 'reactive' : 'desactive'}`)
}

/** Saisie manuelle d'un code (quand on ne peut pas le scanner). */
export async function goToActivation(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = normalizeSupportCode(String(formData.get('code') ?? ''))
  if (!code) return { errors: { code: 'Le code compte 6 signes, par exemple K7M-Q2X.' } }
  redirect(`/activer/${code}`)
}
