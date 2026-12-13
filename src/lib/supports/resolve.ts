import 'server-only'
import { anonClient } from '@/lib/public/page-data'

export type SupportResolution =
  | { status: 'unknown' }
  | { status: 'unassigned' }
  | { status: 'disabled'; org_slug?: string | null }
  | { status: 'active'; path: string }

/**
 * État et destination d'un support (fonction public.resolve_support).
 * Jamais mis en cache : la destination peut changer à tout moment.
 */
export async function resolveSupport(code: string): Promise<SupportResolution> {
  const { data, error } = await anonClient().rpc('resolve_support', { p_code: code })
  if (error) throw new Error(`Résolution du support : ${error.message}`)
  return (data as SupportResolution | null) ?? { status: 'unknown' }
}
