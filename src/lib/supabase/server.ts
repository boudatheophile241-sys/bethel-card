import 'server-only'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { publicEnv } from '@/lib/env'

// Client Supabase lié à la session de l'utilisateur (cookies) : toutes ses requêtes
// passent par la RLS. À utiliser dans les composants serveur, actions et routes.
export async function createClient() {
  const env = publicEnv()
  const cookieStore = await cookies()

  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {
          // Appelé depuis un composant serveur : écriture impossible. Le proxy
          // (src/proxy.ts) rafraîchit la session à chaque requête.
        }
      },
    },
  })
}
