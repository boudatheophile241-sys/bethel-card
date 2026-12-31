'use server'

import { randomUUID } from 'node:crypto'
import { revalidatePath } from 'next/cache'
import { requireOrgRole } from '@/lib/auth/guards'
import { prepareDocument } from '@/lib/moderation/document'
import { moderationErrorMessage, verificationSchema } from '@/lib/moderation/labels'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { fieldErrors } from '@/lib/validation/schemas'

// Demande de badge « entreprise vérifiée » (étape 6b). Le document va dans un
// espace privé que le client ne peut pas relire ; la base revérifie le rôle.

export type VerificationState = { errors?: Record<string, string>; message?: string; done?: boolean; values?: Record<string, string> }

export async function requestVerification(_prev: VerificationState, formData: FormData): Promise<VerificationState> {
  const membership = await requireOrgRole(['owner', 'admin'])
  const org = membership.organizationId
  const values = { rccm: String(formData.get('rccm') ?? '').slice(0, 200), ifu: String(formData.get('ifu') ?? '').slice(0, 200) }
  const parsed = verificationSchema.safeParse(values)
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values }

  // Rien n'est déposé si une demande est déjà en cours ou le badge obtenu.
  const supabase = await createClient()
  const { data: trust } = await supabase.rpc('get_my_trust', { p_org: org })
  const status = (trust as { status: string; verification_status: string } | null)
  if (!status) return { message: moderationErrorMessage(undefined), values }
  if (status.status !== 'active') return { message: moderationErrorMessage('not_active'), values }
  if (status.verification_status === 'pending') return { message: moderationErrorMessage('already_pending'), values }
  if (status.verification_status === 'verified') return { message: moderationErrorMessage('already_verified'), values }

  const document = await prepareDocument(formData.get('document'))
  if ('error' in document) return { errors: { document: document.error }, values }
  const files = createServiceClient().storage.from('private-docs')
  const path = `org/${org}/${randomUUID()}.${document.extension}`
  const { error: uploadError } = await files.upload(path, document.data, { contentType: document.mime, upsert: false })
  if (uploadError) return { message: 'Le document n’a pas pu être envoyé. Réessayez.', values }

  const { error } = await supabase.rpc('request_verification', { p_org: org, p_rccm: parsed.data.rccm, p_ifu: parsed.data.ifu || null, p_document_path: path })
  if (error) {
    await files.remove([path])
    return { message: moderationErrorMessage(error.message), values }
  }
  revalidatePath('/espace', 'layout')
  return { done: true }
}
