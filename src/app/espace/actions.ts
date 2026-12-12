'use server'

import { requireUser } from '@/lib/auth/guards'
import { sendVerificationEmail } from '@/lib/email-verification'
import { createClient } from '@/lib/supabase/server'

export type ResendState = { message?: string; tone?: 'success' | 'error' }

export async function resendVerification(): Promise<ResendState> {
  const user = await requireUser()
  const supabase = await createClient()
  const { data } = await supabase
    .from('user_accounts')
    .select('first_name, email_verified_at')
    .eq('id', user.id)
    .maybeSingle()
  if (data?.email_verified_at) return { message: 'Votre adresse est déjà confirmée.', tone: 'success' }

  const result = await sendVerificationEmail({ id: user.id, email: user.email, firstName: data?.first_name })
  if (result === 'rate_limited') {
    return { message: 'Trop de demandes. Réessayez dans une heure.', tone: 'error' }
  }
  return { message: `Un nouveau lien a été envoyé à ${user.email}.`, tone: 'success' }
}
