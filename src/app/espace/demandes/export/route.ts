import { NextResponse } from 'next/server'
import { requireOrgRole } from '@/lib/auth/guards'
import { STATUS_LABELS, csvCell, isLeadStatus } from '@/lib/leads/labels'
import { formatPhone } from '@/lib/public/links'
import { createClient } from '@/lib/supabase/server'

// Export CSV des demandes (droit lead_export, toutes les offres, même
// expirées). Lecture sous la RLS, export journalisé. Séparateur « ; » et BOM
// UTF-8 pour une ouverture directe dans Excel en français.

type Row = {
  created_at: string
  name: string | null
  whatsapp: string | null
  email: string | null
  locality: string | null
  message: string | null
  status: string
  first_response_at: string | null
  anonymized_at: string | null
  services: { title: string } | null
}

const PAGE = 1000

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('fr-FR', { timeZone: 'Africa/Ouagadougou', dateStyle: 'short', timeStyle: 'short' }) : ''

export async function GET() {
  const membership = await requireOrgRole(['owner', 'admin'])
  const supabase = await createClient()
  // L'API renvoie au plus 1 000 lignes à la fois : lecture par pages.
  const rows: Row[] = []
  for (;;) {
    const { data, error } = await supabase
      .from('leads')
      .select('created_at, name, whatsapp, email, locality, message, status, first_response_at, anonymized_at, services(title)')
      .eq('organization_id', membership.organizationId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(rows.length, rows.length + PAGE - 1)
    if (error) return NextResponse.json({ error: 'Export impossible.' }, { status: 500 })
    rows.push(...((data ?? []) as unknown as Row[]))
    if ((data ?? []).length < PAGE) break
  }

  const { error: logError } = await supabase.rpc('log_lead_export', { p_org: membership.organizationId, p_count: rows.length })
  if (logError) return NextResponse.json({ error: 'Votre offre ne permet pas l’export.' }, { status: 403 })

  const header = ['Reçue le', 'Nom', 'WhatsApp', 'E-mail', 'Localité', 'Service', 'Message', 'Statut', 'Première réponse']
  const lines = rows.map((r) =>
    [
      date(r.created_at),
      r.anonymized_at ? 'Demande effacée' : r.name,
      // « 226 70 11 22 33 » : lu comme du texte par le tableur, sans « + » initial
      // qui serait pris pour une formule.
      r.whatsapp ? formatPhone(r.whatsapp).replace(/^\+/, '') : '',
      r.email,
      r.locality,
      r.services?.title ?? '',
      r.message,
      isLeadStatus(r.status) ? STATUS_LABELS[r.status] : r.status,
      date(r.first_response_at),
    ]
      .map(csvCell)
      .join(';'),
  )
  const csv = '﻿' + [header.map(csvCell).join(';'), ...lines].join('\r\n')
  const day = new Date().toISOString().slice(0, 10)
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="demandes-${membership.organization.slug}-${day}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
