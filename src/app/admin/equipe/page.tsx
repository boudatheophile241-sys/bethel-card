import { Suspense } from 'react'
import { requireStaff } from '@/lib/auth/guards'
import { ROLE_LABELS } from '@/lib/console/labels'
import { formatDay } from '@/lib/content/dates'
import { createClient } from '@/lib/supabase/server'
import { Loading, PageTitle, Restricted, Unavailable } from '../parts'
import { AddStaffForm, UpdateStaffForm } from './forms'

// Console : équipe Bethel Digital et rôles (étape 6c), super-administrateur.

type Member = { user_id: string; email: string; role: string; active: boolean; created_at: string; me: boolean }

async function Team() {
  const user = await requireStaff()
  if (user.role !== 'super_admin') return <Restricted title="Équipe" roles="super-administrateur" />
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('admin_team')
  if (error || !data) return <Unavailable />
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Équipe">Les personnes de Bethel Digital qui peuvent ouvrir la console.</PageTitle>
      <ul className="flex flex-col gap-2">
        {(data as Member[]).map((m) => (
          <li key={m.user_id} className="rounded-2xl border border-bordure bg-white px-4 py-3">
            <p className="font-semibold break-all">{m.email}</p>
            <p className="text-sm text-ardoise">
              {ROLE_LABELS[m.role] ?? m.role} · depuis le {formatDay(m.created_at)}
              {m.active ? '' : ' · '}
              {m.active ? null : <span className="font-semibold text-erreur">accès retiré</span>}
            </p>
            {m.me ? <p className="text-sm text-ardoise">C’est vous. Votre propre accès ne se modifie pas ici.</p> : <UpdateStaffForm user={m.user_id} role={m.role} active={m.active} />}
          </li>
        ))}
      </ul>
      <section className="flex flex-col gap-4 rounded-2xl border border-bordure bg-white p-5">
        <div>
          <h2 className="font-titre text-lg font-semibold">Ajouter une personne</h2>
          <p className="mt-1 text-[15px] text-ardoise">Elle doit d’abord créer un compte Bethel Card et confirmer son adresse e-mail.</p>
        </div>
        <AddStaffForm />
      </section>
    </div>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Team />
    </Suspense>
  )
}
