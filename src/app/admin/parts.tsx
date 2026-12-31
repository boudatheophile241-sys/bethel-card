import Link from 'next/link'
import { PERIODS } from '@/lib/console/labels'

// Éléments communs aux pages de la console.

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div>
      <h1 className="font-titre text-2xl font-semibold">{title}</h1>
      {children ? <p className="mt-1 text-[15px] text-ardoise">{children}</p> : null}
    </div>
  )
}

export function Restricted({ title, roles }: { title: string; roles: string }) {
  return <PageTitle title={title}>Cette page est réservée au rôle {roles}.</PageTitle>
}

export function Chips({ label, items }: { label: string; items: { href: string; label: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.active ? 'page' : undefined}
          className={`flex h-11 shrink-0 items-center rounded-full border-[1.5px] px-3.5 text-[13px] whitespace-nowrap ${
            i.active ? 'border-encre bg-encre font-semibold text-white' : 'border-bordure bg-white font-medium text-encre'
          }`}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  )
}

export function PeriodChips({ path, days }: { path: string; days: number }) {
  return <Chips label="Période" items={PERIODS.map((p) => ({ href: `${path}?jours=${p}`, label: p === 365 ? '12 mois' : `${p} jours`, active: p === days }))} />
}

export function OrgCounts({ rows, unit }: { rows: { id: string; name: string; count: number; extra?: string }[]; unit: string }) {
  if (rows.length === 0) return <p className="text-[15px] text-ardoise">Rien sur cette période.</p>
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => (
        <li key={r.id}>
          <Link href={`/admin/entreprises/${r.id}`} className="flex min-h-11 items-center gap-3 rounded-2xl border border-bordure bg-white px-4 py-3 text-sm hover:border-vert">
            <span className="min-w-0 grow truncate font-semibold">{r.name}</span>
            <span className="shrink-0 text-right tabular-nums">
              <span className="block font-semibold">
                {new Intl.NumberFormat('fr-FR').format(r.count)} {unit}
              </span>
              {r.extra ? <span className="block text-ardoise">{r.extra}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export const Loading = () => <p className="text-sm text-ardoise">Chargement…</p>
export const Unavailable = () => <p className="text-[15px] text-ardoise">Ces informations sont momentanément indisponibles.</p>
