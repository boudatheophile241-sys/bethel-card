'use server'

import { redirect } from 'next/navigation'
import { safeNextPath } from '@/lib/auth/next-path'
import { sendVerificationEmail } from '@/lib/email-verification'
import { publicEnv } from '@/lib/env'
import { createClient } from '@/lib/supabase/server'
import {
  fieldErrors,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from '@/lib/validation/schemas'

export type FormState = {
  errors?: Record<string, string>
  message?: string
  success?: string
  values?: Record<string, string>
}

function text(formData: FormData, key: string): string {
  const v = formData.get(key)
  return typeof v === 'string' ? v : ''
}

// ------------------------------------------------------------------ Inscription
export async function signUp(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    firstName: text(formData, 'firstName'),
    lastName: text(formData, 'lastName'),
    email: text(formData, 'email'),
  }
  const parsed = signUpSchema.safeParse({ ...values, password: text(formData, 'password') })
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { first_name: parsed.data.firstName, last_name: parsed.data.lastName } },
  })

  if (error) {
    const messages: Record<string, string> = {
      user_already_exists: 'Un compte existe déjà avec cette adresse. Connectez-vous.',
      email_exists: 'Un compte existe déjà avec cette adresse. Connectez-vous.',
      weak_password: 'Mot de passe trop faible : au moins 8 caractères, avec des lettres et des chiffres.',
      over_request_rate_limit: 'Trop de tentatives. Réessayez dans quelques minutes.',
      over_email_send_rate_limit: 'Trop de tentatives. Réessayez dans quelques minutes.',
    }
    return { message: messages[error.code ?? ''] ?? "L'inscription n'a pas abouti. Réessayez.", values }
  }

  if (data.user && data.session) {
    // La page est en ligne sans attendre la confirmation (ADR 0009, 0012).
    await sendVerificationEmail({ id: data.user.id, email: parsed.data.email, firstName: parsed.data.firstName })
    redirect('/bienvenue')
  }
  return { message: "L'inscription n'a pas abouti. Réessayez.", values }
}

// -------------------------------------------------------------------- Connexion
export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: text(formData, 'email') }
  const parsed = signInSchema.safeParse({ ...values, password: text(formData, 'password') })
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)
  if (error) {
    if (error.code === 'over_request_rate_limit') {
      return { message: 'Trop de tentatives. Réessayez dans quelques minutes.', values }
    }
    return { message: 'Adresse e-mail ou mot de passe incorrect.', values }
  }
  redirect(safeNextPath(formData.get('suite')) ?? '/espace')
}

// --------------------------------------------------------- Mot de passe oublié
export async function forgotPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = { email: text(formData, 'email') }
  const parsed = forgotPasswordSchema.safeParse(values)
  if (!parsed.success) return { errors: fieldErrors(parsed.error), values }

  const supabase = await createClient()
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/reinitialiser-mot-de-passe`,
  })
  // Réponse identique que le compte existe ou non (pas d'énumération des comptes).
  return {
    success: 'Si un compte existe avec cette adresse, vous allez recevoir un lien pour choisir un nouveau mot de passe.',
  }
}

// -------------------------------------------------- Nouveau mot de passe
export async function resetPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse({
    password: text(formData, 'password'),
    confirm: text(formData, 'confirm'),
  })
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }

  const supabase = await createClient()
  const { data: claims } = await supabase.auth.getClaims()
  if (!claims?.claims) {
    return { message: 'Ce lien a expiré. Demandez un nouveau lien depuis « Mot de passe oublié ».' }
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password })
  if (error) {
    return {
      message:
        error.code === 'same_password'
          ? "Choisissez un mot de passe différent de l'ancien."
          : "Le mot de passe n'a pas pu être changé. Réessayez.",
    }
  }
  redirect('/espace')
}

// ------------------------------------------------------------------ Déconnexion
export async function signOut(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/connexion')
}
