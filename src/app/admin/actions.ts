'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { requireStaff, requireUser } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { isProvisionalDomain } from '@/lib/supports/qr'
import { SUPPORT_TYPES } from '@/lib/supports/labels'
import { fieldErrors } from '@/lib/validation/schemas'

// Administration Bethel Digital (étape 3b) : double authentification du
// personnel (ADR 0008) et création des lots de codes (ADR 0006, 0015).

export type EnrollState = { factorId?: string; qr?: string; secret?: string; message?: string }
export type VerifyState = { message?: string }

/** Démarre l'inscription d'une application d'authentification (TOTP). */
export async function startTotpEnrollment(): Promise<EnrollState> {
  await requireUser()
  const supabase = await createClient()
  // Une tentative abandonnée laisse un facteur non vérifié : on repart de zéro.
  const { data: list } = await supabase.auth.mfa.listFactors()
  for (const factor of list?.all ?? []) {
    if (factor.factor_type === 'totp' && factor.status === 'unverified') {
      await supabase.auth.mfa.unenroll({ factorId: factor.id })
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Bethel Card' })
  if (error || !data) return { message: 'La double authentification n’a pas pu être préparée. Réessayez.' }
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret }
}

/** Vérifie le code à 6 chiffres : la session passe au niveau « aal2 ». */
export async function verifyTotp(_prev: VerifyState, formData: FormData): Promise<VerifyState> {
  await requireUser()
  const factorId = z.uuid().safeParse(formData.get('factorId'))
  const code = z
    .string()
    .regex(/^\d{6}$/)
    .safeParse(String(formData.get('code') ?? '').replace(/\s/g, ''))
  if (!factorId.success) return { message: 'Requête invalide. Rechargez la page.' }
  if (!code.success) return { message: 'Saisissez les 6 chiffres affichés par l’application.' }

  const supabase = await createClient()
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factorId.data, code: code.data })
  if (error) return { message: 'Code incorrect ou expiré. Saisissez le code affiché en ce moment.' }
  redirect('/admin/entreprises')
}

const batchSchema = z.object({
  label: z.string().trim().min(1, 'Donnez un libellé au lot, par exemple « Cartes AGM, décembre ».').max(120, '120 caractères au plus.'),
  type: z.enum(SUPPORT_TYPES.map((t) => t.value) as [string, ...string[]], { message: 'Choisissez un type.' }),
  quantity: z.coerce.number({ message: 'Indiquez un nombre.' }).int('Nombre entier.').min(1, 'Au moins 1.').max(100, '100 au plus par lot.'),
  notes: z.string().trim().max(1000, '1 000 caractères au plus.'),
})

export type BatchState = { errors?: Record<string, string>; message?: string }

export async function createBatch(_prev: BatchState, formData: FormData): Promise<BatchState> {
  await requireStaff()
  const parsed = batchSchema.safeParse({
    label: formData.get('label') ?? '',
    type: formData.get('type') ?? '',
    quantity: formData.get('quantity') ?? '',
    notes: formData.get('notes') ?? '',
  })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }

  // Tant que le domaine définitif n'est pas en place, uniquement des codes
  // d'essai (décision du fondateur du 2026-12-13).
  const isTest = isProvisionalDomain() || formData.get('is_test') === 'on'

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('create_support_batch', {
    p_label: parsed.data.label,
    p_type: parsed.data.type,
    p_quantity: parsed.data.quantity,
    p_has_nfc: formData.get('has_nfc') === 'on',
    p_is_test: isTest,
    p_notes: parsed.data.notes,
  })
  if (error || !data) {
    return { message: error?.code === '42501' ? 'Action réservée au personnel « opérations ».' : 'Le lot n’a pas pu être créé. Réessayez.' }
  }
  redirect(`/admin/supports?lot=${data as string}`)
}
