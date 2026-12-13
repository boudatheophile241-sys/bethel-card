import Link from 'next/link'
import { Suspense } from 'react'
import { Icon } from '@/components/icons'
import { ACTION_PATHS, Stroke } from '@/components/public/parts'
import { ButtonLink } from '@/components/ui'
import { requireOrgRole } from '@/lib/auth/guards'
import { getEntitlements } from '@/lib/content/server'
import { createClient } from '@/lib/supabase/server'
import { formatSupportCode } from '@/lib/supports/code'
import { supportTypeLabel, targetLabel } from '@/lib/supports/labels'

type Row = {
  id: string
  code: string
  type: string
  label: string | null
  status: 'active' | 'disabled'
  target_kind: string
  is_test: boolean
  member_profiles: { first_name: string; last_name: string } | null
}

async function Supports() {
  const membership = await requireOrgRole(['owner', 'admin'])
  const supabase = await createClient()
  const [{ data }, entitlements] = await Promise.all([
    supabase
      .from('supports')
      .select('id, code, type, label, status, target_kind, is_test, member_profiles(first_name, last_name)')
      .eq('organization_id', membership.organizationId)
      .order('activated_at', { ascending: false }),
    getEntitlements(supabase, membership.organizationId),
  ])
  const rows = (data ?? []) as unknown as Row[]
  const active = rows.filter((r) => r.status === 'active').length
  const limit = entitlements.limit('max_supports')

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-titre text-2xl font-semibold">Supports</h1>
          <p className="mt-1 text-[15px] text-ardoise">
            Vos QR codes et cartes NFC. Chacun garde son adresse : changez sa destination sans le réimprimer.
          </p>
          <p className="mt-1 text-[13px] font-medium text-ardoise">
            {limit === 0
              ? 'Les supports ne sont pas inclus dans votre offre actuelle.'
              : `Supports actifs : ${active}${limit === null ? '' : ` sur ${limit} avec votre offre`}`}
          </p>
        </div>
        <ButtonLink href="/espace/supports/activer" className="shrink-0 gap-2 whitespace-nowrap sm:w-auto">
          <Icon name="plus" />
          Activer un support
        </ButtonLink>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-bordure bg-white p-5 text-[15px] text-ardoise">
          Aucun support pour l’instant. Bethel Digital vous remet vos cartes, kakemonos ou autocollants : scannez le QR
          code de chacun avec votre téléphone pour l’activer, ou saisissez son code.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((r) => {
            const profile = r.member_profiles ? `${r.member_profiles.first_name} ${r.member_profiles.last_name}`.trim() : null
            return (
              <li key={r.id}>
                <Link
                  href={`/espace/supports/${r.id}`}
                  className="flex min-h-16 items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3 hover:border-vert"
                >
                  <span className="flex min-w-0 grow flex-col">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="break-words text-[15px] font-semibold">{r.label ?? supportTypeLabel(r.type)}</span>
                      {r.status === 'active' ? (
                        <span className="rounded-full bg-brume px-2.5 py-0.5 text-[12px] font-semibold text-vert-profond">Actif</span>
                      ) : (
                        <span className="rounded-full bg-archive-fond px-2.5 py-0.5 text-[12px] font-semibold text-archive">Désactivé</span>
                      )}
                      {r.is_test ? (
                        <span className="rounded-full bg-nouveau-fond px-2.5 py-0.5 text-[12px] font-semibold text-nouveau">Essai</span>
                      ) : null}
                    </span>
                    <span className="text-[13px] text-ardoise">
                      {supportTypeLabel(r.type)} · {formatSupportCode(r.code)} · {targetLabel(r.target_kind, profile)}
                    </span>
                  </span>
                  <Stroke path={ACTION_PATHS.next} className="h-5 w-5 shrink-0 text-ardoise" width={2} />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Supports />
    </Suspense>
  )
}

