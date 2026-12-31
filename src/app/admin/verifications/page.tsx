import Link from 'next/link'
import { Suspense } from 'react'
import { requireStaff } from '@/lib/auth/guards'
import { formatPhone } from '@/lib/public/links'
import { createClient } from '@/lib/supabase/server'
import { ReviewForm } from '../moderation/forms'

// Console : demandes de badge « entreprise vérifiée » (étape 6b).

type Row = {
  id: string; rccm: string; ifu: string | null; status: string; reason: string | null; created_at: string; reviewed_at: string | null; reviewed_by: string | null
  org_id: string; org_name: string; org_slug: string; city: string | null; phone: string | null
}
const FILTERS = [
  ['pending', 'À examiner'],
  ['approved', 'Acceptées'],
  ['rejected', 'Refusées'],
] as const
const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone: 'Africa/Ouagadougou' })
const fmt = (iso: string) => dateFormat.format(new Date(iso))

async function List({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  await requireStaff()
  const { etat = 'pending' } = await searchParams
  const status = FILTERS.some(([v]) => v === etat) ? etat : 'pending'
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_verifications', { p_status: status })
  if (error) return <p className="text-[15px] text-ardoise">{error.code === '42501' ? 'Réservé aux rôles « modérateur » et « super-administrateur ».' : 'Liste indisponible. Réessayez.'}</p>
  const rows = data as Row[]
  return (
    <>
      <nav aria-label="Filtres" className="flex gap-2 overflow-x-auto">
        {FILTERS.map(([v, label]) => (
          <Link key={v} href={`/admin/verifications?etat=${v}`} aria-current={v === status ? 'page' : undefined} className={`inline-flex min-h-11 items-center whitespace-nowrap rounded-xl border px-4 text-sm font-semibold ${v === status ? 'border-vert bg-brume text-vert-profond' : 'border-bordure bg-white text-ardoise'}`}>
            {label}
          </Link>
        ))}
      </nav>
      {rows.length === 0 ? <p className="text-[15px] text-ardoise">Aucune demande.</p> : null}
      {rows.map((r) => (
        <article key={r.id} className="flex flex-col gap-3 rounded-2xl border border-bordure bg-white p-4">
          <div>
            <h2 className="font-semibold">
              <Link href={`/admin/entreprises/${r.org_id}`} className="text-vert-profond underline-offset-4 hover:underline">
                {r.org_name}
              </Link>
            </h2>
            <p className="text-[13px] text-ardoise">
              Demande du {fmt(r.created_at)}
              {r.city ? ` · ${r.city}` : ''}
              {r.phone ? ` · ${formatPhone(r.phone)}` : ''}
            </p>
          </div>
          <dl className="grid gap-2 text-[15px] sm:grid-cols-2">
            <div>
              <dt className="text-[13px] text-ardoise">RCCM</dt>
              <dd className="break-words font-semibold">{r.rccm}</dd>
            </div>
            <div>
              <dt className="text-[13px] text-ardoise">IFU</dt>
              <dd className="break-words font-semibold">{r.ifu ?? 'Non indiqué'}</dd>
            </div>
          </dl>
          <a href={`/admin/verifications/${r.id}/document`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-vert-profond underline-offset-4 hover:underline">
            Ouvrir le document
          </a>
          {r.status === 'pending' ? (
            <ReviewForm request={r.id} />
          ) : (
            <p className="text-[13px] text-ardoise">
              Traitée le {r.reviewed_at ? fmt(r.reviewed_at) : '—'} par {r.reviewed_by ?? 'agent inconnu'}
              {r.reason ? ` : « ${r.reason} »` : ''}
            </p>
          )}
        </article>
      ))}
    </>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<{ etat?: string }> }) {
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Vérifications</h1>
        <p className="mt-1 text-[15px] text-ardoise">Comparez le nom, le numéro RCCM et le document avant d’accorder le badge.</p>
      </div>
      <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  )
}
