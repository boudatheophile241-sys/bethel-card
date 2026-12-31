import Link from 'next/link'
import { Suspense } from 'react'
import { z } from 'zod'
import { requireStaff } from '@/lib/auth/guards'
import { AUDIT_CATEGORIES, auditDetail, auditLabel } from '@/lib/console/labels'
import { formatDayTime } from '@/lib/content/dates'
import { createClient } from '@/lib/supabase/server'
import { Chips, Loading, PageTitle, Restricted, Unavailable } from '../parts'

// Console : journal d'audit (étape 6c), super-administrateur seulement.

type Entry = {
  id: number
  occurred_at: string
  actor_kind: 'user' | 'staff' | 'system'
  actor: string | null
  org_id: string | null
  org_name: string | null
  action: string
  target_table: string | null
  metadata: Record<string, unknown>
}
type Search = Promise<{ type?: string | string[]; entreprise?: string | string[]; avant?: string | string[] }>
const KINDS = { user: 'Client', staff: 'Équipe', system: 'Automatique' }

async function Journal({ searchParams }: { searchParams: Search }) {
  const user = await requireStaff()
  if (user.role !== 'super_admin') return <Restricted title="Journal" roles="super-administrateur" />
  const raw = await searchParams
  const category = AUDIT_CATEGORIES.find(([v]) => v === raw.type)?.[0] ?? null
  const org = z.uuid().safeParse(raw.entreprise).data ?? null
  const before = z.coerce.number().int().positive().safeParse(raw.avant).data ?? null
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_audit_log', { p_category: category, p_org: org, p_before: before })
  if (error || !data) return <Unavailable />
  const entries = data as Entry[]
  const href = (type: string | null, avant?: number) => {
    const q = new URLSearchParams({ ...(type ? { type } : {}), ...(org ? { entreprise: org } : {}), ...(avant ? { avant: String(avant) } : {}) })
    return `/admin/journal${q.size ? `?${q}` : ''}`
  }

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Journal">Rien ne peut y être modifié ni effacé.</PageTitle>
      <Chips
        label="Type d’action"
        items={[{ href: href(null), label: 'Tout', active: !category }, ...AUDIT_CATEGORIES.map(([v, label]) => ({ href: href(v), label, active: category === v }))]}
      />
      {org ? (
        <p className="text-[15px]">
          Une seule entreprise{entries[0]?.org_name ? ` : ${entries[0].org_name}` : ''}.{' '}
          <Link href={category ? `/admin/journal?type=${category}` : '/admin/journal'} className="font-semibold text-vert-profond underline-offset-4 hover:underline">
            Voir toutes
          </Link>
        </p>
      ) : null}
      {entries.length === 0 ? <p className="text-[15px] text-ardoise">Aucune action.</p> : null}
      <ol className="flex flex-col gap-2">
        {entries.map((e) => {
          const detail = auditDetail(e)
          return (
            <li key={e.id} className="rounded-2xl border border-bordure bg-white px-4 py-3 text-sm">
              <p className="text-[15px] font-semibold">{auditLabel(e.action)}</p>
              {detail ? <p className="break-words">{detail}</p> : null}
              <p className="break-words text-ardoise">
                {formatDayTime(e.occurred_at)} · {KINDS[e.actor_kind]}
                {e.actor ? ` (${e.actor})` : ''}
              </p>
              {e.org_id && e.org_name ? (
                <Link href={`/admin/entreprises/${e.org_id}`} className="inline-flex min-h-11 items-center font-semibold text-vert-profond underline-offset-4 hover:underline">
                  {e.org_name}
                </Link>
              ) : null}
            </li>
          )
        })}
      </ol>
      {entries.length === 50 ? (
        <Link href={href(category, entries[49].id)} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-bordure bg-white px-5 text-[15px] font-semibold hover:bg-neige">
          Actions plus anciennes
        </Link>
      ) : null}
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<Loading />}>
      <Journal searchParams={searchParams} />
    </Suspense>
  )
}
