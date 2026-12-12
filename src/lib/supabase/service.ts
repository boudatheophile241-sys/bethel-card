import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { publicEnv } from '@/lib/env'

// Client « service » : contourne la RLS. Réservé à des opérations serveur précises
// et listées (CLAUDE.md § 4) :
//   - jetons de vérification d'e-mail (email_verifications) ;
// Toute nouvelle utilisation doit être ajoutée à cette liste et justifiée.
export function createServiceClient() {
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!secret) {
    throw new Error('SUPABASE_SECRET_KEY manquante (voir .env.example).')
  }
  return createClient(publicEnv().NEXT_PUBLIC_SUPABASE_URL, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}
