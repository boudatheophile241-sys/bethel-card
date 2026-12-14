import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { publicEnv } from '@/lib/env'

// Client « service » : contourne la RLS. Réservé à des opérations serveur précises
// et listées (CLAUDE.md § 4) :
//   - jetons de vérification d'e-mail (email_verifications) ;
//   - demandes de devis publiques : submit_lead et rate_limit_hit, après le
//     captcha (src/app/[entreprise]/devis/actions.ts, étape 5a) ;
//   - envoi des e-mails en attente : claim_notifications et complete_notification
//     (src/lib/leads/deliver.ts, étape 5b) ;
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
