import Link from 'next/link'
import { Suspense } from 'react'
import { requireStaff } from '@/lib/auth/guards'
import { formatTime } from '@/lib/content/dates'
import { createClient } from '@/lib/supabase/server'
import { Loading, PageTitle, Restricted, Unavailable } from '../parts'

// Console : accès ouverts par les clients (mode support, étape 6c, ADR 0007).

type Session = { org_id: string; org_name: string; reason: string; expires_at: string }

async function Sessions() {
  const user = await requireStaff()
  if (user.role !== 'support' && user.role !== 'super_admin') return <Restricted title="Mode support" roles="support client" />
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_support_sessions')
  if (error || !data) return <Unavailable />
  const sessions = data as Session[]
  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Mode support">Le client ouvre l’accès à ses demandes depuis son espace, page « Assistance », pour 2 heures.</PageTitle>
      {sessions.length === 0 ? <p className="text-[15px] text-ardoise">Aucun accès ouvert en ce moment.</p> : null}
      <ul className="flex flex-col gap-2">
        {sessions.map((s) => (
          <li key={s.org_id} className="flex flex-col gap-2 rounded-2xl border border-bordure bg-white px-4 py-3">
            <h2 className="font-semibold">{s.org_name}</h2>
            <p className="text-[15px] break-words">« {s.reason} »</p>
            <p className="text-sm text-ardoise">Ouvert jusqu’à {formatTime(s.expires_at)}. Chaque lecture est notée et visible du client.</p>
            {/* Jamais de préchargement : ouvrir la page est une lecture. */}
            <Link href={`/admin/support/${s.org_id}`} prefetch={false} className="inline-flex min-h-11 items-center self-start rounded-xl border border-bordure px-5 text-[15px] font-semibold hover:bg-neige">
              Lire ses demandes
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Sessions />
    </Suspense>
  )
}
