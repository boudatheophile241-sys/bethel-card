import { NextResponse } from 'next/server'
import { z } from 'zod'
import { requireStaff } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'

// Justificatif RCCM : la RLS ne rend le chemin qu'à un modérateur (double
// authentification) ; le lien vers le fichier privé expire en 60 secondes.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireStaff()
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) return new NextResponse('Document introuvable.', { status: 404 })
  const supabase = await createClient()
  const { data } = await supabase.from('verification_requests').select('document_path').eq('id', id.data).maybeSingle()
  if (!data) return new NextResponse('Document introuvable.', { status: 404 })
  const { data: signed } = await createServiceClient().storage.from('private-docs').createSignedUrl(data.document_path as string, 60)
  if (!signed) return new NextResponse('Document indisponible.', { status: 502 })
  return NextResponse.redirect(signed.signedUrl, { status: 307, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } })
}
