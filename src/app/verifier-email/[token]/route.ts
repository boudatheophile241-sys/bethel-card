import { NextResponse, type NextRequest } from 'next/server'
import { consumeVerificationToken } from '@/lib/email-verification'

// Lien de confirmation d'adresse (ADR 0012). Réponse 307 : jamais mise en cache.
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const userId = await consumeVerificationToken(token)
  const destination = userId ? '/espace?email=verifie' : '/espace?email=lien-invalide'
  const response = NextResponse.redirect(new URL(destination, request.nextUrl.origin), 307)
  response.headers.set('Cache-Control', 'no-store')
  return response
}
