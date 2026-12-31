import { NextResponse } from 'next/server'
import { requireOrgRole } from '@/lib/auth/guards'
import { mediaUrl } from '@/lib/public/page-data'
import { createClient } from '@/lib/supabase/server'

// Export complet (ADR 0023), réservé au propriétaire : le contrôle, le contenu
// et la ligne de journal sont dans la fonction export_my_data de la base.

export async function GET() {
  const membership = await requireOrgRole(['owner'])
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('export_my_data', { p_org: membership.organizationId })
  if (error || !data) return NextResponse.json({ error: 'Export impossible.' }, { status: 500 })
  const content = data as { images?: { chemin: string }[] | null }
  content.images = content.images?.map((i) => ({ ...i, adresse: mediaUrl(i.chemin) })) ?? []
  const day = new Date().toISOString().slice(0, 10)
  return new NextResponse(JSON.stringify(content, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="bethel-card-${membership.organization.slug}-${day}.json"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
