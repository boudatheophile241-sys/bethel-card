import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { qrPng, qrSvg } from './qr'

/**
 * QR code d'un support, pour l'espace client et la page admin. La lecture passe
 * par la RLS : membres de l'entreprise du support, ou personnel Bethel Digital.
 */
export async function qrResponse(request: NextRequest, id: string, format: 'svg' | 'png') {
  const headers: Record<string, string> = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse(null, { status: 404, headers })

  const supabase = await createClient()
  const { data } = await supabase.from('supports').select('code').eq('id', id).maybeSingle()
  if (!data) return new NextResponse(null, { status: 404, headers })

  const code = data.code as string
  if (request.nextUrl.searchParams.get('telecharger') === '1') {
    headers['Content-Disposition'] = `attachment; filename="bethel-card-${code}.${format}"`
  }
  if (format === 'svg') {
    return new NextResponse(await qrSvg(code), { headers: { ...headers, 'Content-Type': 'image/svg+xml; charset=utf-8' } })
  }
  return new NextResponse(new Uint8Array(await qrPng(code)), { headers: { ...headers, 'Content-Type': 'image/png' } })
}
