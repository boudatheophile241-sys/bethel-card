import { z } from 'zod'

// Variables publiques : lues explicitement pour que Next.js les intègre au code client.
const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url(),
})

// Sans NEXT_PUBLIC_SITE_URL sur Vercel : en production, l'adresse principale du projet
// (bethel-card.vercel.app) ; en aperçu, l'adresse de la branche. Variables système
// exposées par Vercel au moment du build.
function vercelUrl() {
  const host =
    process.env.NEXT_PUBLIC_VERCEL_ENV === 'production'
      ? process.env.NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL
      : process.env.NEXT_PUBLIC_VERCEL_BRANCH_URL || process.env.NEXT_PUBLIC_VERCEL_URL
  return host ? `https://${host}` : undefined
}

export function publicEnv() {
  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || vercelUrl(),
  })
  if (!parsed.success) {
    throw new Error(
      'Configuration incomplète : renseignez NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY et NEXT_PUBLIC_SITE_URL dans .env.local (voir .env.example).',
    )
  }
  return parsed.data
}
