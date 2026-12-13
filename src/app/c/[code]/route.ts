import { NextResponse, type NextRequest } from 'next/server'
import { normalizeSupportCode } from '@/lib/supports/code'
import { resolveSupport } from '@/lib/supports/resolve'

// Adresse permanente d'un support : bethelcard.com/c/{code} (ADR 0006, 0015).
// Toujours une redirection temporaire (307), jamais 301, et jamais mise en
// cache : les téléphones et les lecteurs de QR ne doivent pas mémoriser la
// destination, que le client peut changer à tout moment.
// Aucune statistique n'est enregistrée ici (robots et aperçus de liens passent
// aussi par cette adresse) : la page d'arrivée la mesurera (étape 5), grâce à
// « via » (code du support) et « n=1 » (puce NFC).

const HEADERS = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }

function to(request: NextRequest, path: string, params?: Record<string, string>) {
  const url = new URL(path, request.nextUrl.origin)
  for (const [k, v] of Object.entries(params ?? {})) url.searchParams.set(k, v)
  return NextResponse.redirect(url, { status: 307, headers: HEADERS })
}

function notFound() {
  return new NextResponse(
    '<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Code inconnu</title><body style="font-family:system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem;color:#0C1F18"><h1 style="font-size:1.4rem">Ce code n’existe pas</h1><p style="color:#4A5A53">Vérifiez l’adresse, ou scannez à nouveau le QR code.</p><p><a href="/" style="color:#127A50;font-weight:600">Découvrir Bethel Card</a></p></body></html>',
    { status: 404, headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' } },
  )
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = normalizeSupportCode((await params).code)
  if (!code) return notFound()

  const support = await resolveSupport(code)
  switch (support.status) {
    case 'unknown':
      return notFound()
    case 'unassigned':
      return to(request, `/activer/${code}`)
    case 'disabled':
      return to(request, `/c/${code}/inactif`)
    case 'active': {
      const via: Record<string, string> = { via: code }
      if (request.nextUrl.searchParams.get('n') === '1') via.n = '1'
      return to(request, support.path, via)
    }
  }
}
