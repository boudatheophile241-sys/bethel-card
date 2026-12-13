import 'server-only'
import { createHmac } from 'node:crypto'
import type { createServiceClient } from '@/lib/supabase/service'

// Limitation de débit (ADR 0008) : la base ne reçoit qu'une empreinte HMAC de
// l'adresse IP et de la route, jamais l'adresse en clair. La clé secrète du
// serveur sert de sel : l'empreinte ne peut pas être retrouvée par essais.

export function clientIp(headers: Headers): string {
  return headers.get('x-real-ip') ?? headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'inconnue'
}

export function rateKey(scope: string, value: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY
  if (!secret) throw new Error('SUPABASE_SECRET_KEY manquante (voir .env.example).')
  return `${scope}:${createHmac('sha256', secret).update(`${scope}|${value}`).digest('hex').slice(0, 40)}`
}

type Rule = { key: string; max: number; windowSeconds: number }

/** Vrai si toutes les règles sont respectées (chaque passage est compté). */
export async function underLimits(service: ReturnType<typeof createServiceClient>, rules: Rule[]): Promise<boolean> {
  for (const rule of rules) {
    const { data, error } = await service.rpc('rate_limit_hit', { p_key: rule.key, p_max: rule.max, p_window_seconds: rule.windowSeconds })
    if (error) throw new Error('Limitation de débit indisponible.')
    if (data !== true) return false
  }
  return true
}
