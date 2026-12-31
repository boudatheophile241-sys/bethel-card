// Chiffres et graphiques simples, communs à l'espace client et à la console.

const nf = new Intl.NumberFormat('fr-FR')

export function Figure({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="flex flex-col-reverse gap-0.5 rounded-2xl border border-bordure bg-white p-4">
      <dt className="text-[13px] leading-snug text-ardoise">
        <span className="font-semibold text-encre">{label}</span>
        <span className="block">{hint}</span>
      </dt>
      <dd className="font-titre text-3xl font-semibold text-vert-profond">{nf.format(value)}</dd>
    </div>
  )
}

export function Bars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n))
  return (
    <ul className="flex flex-col gap-2">
      {rows.map(([label, n]) => (
        <li key={label} className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-2 text-sm">
          <span className="truncate">{label}</span>
          <span className="h-2.5 rounded-full bg-brume" aria-hidden="true">
            <span className="block h-2.5 rounded-full bg-vert" style={{ width: `${(n / max) * 100}%` }} />
          </span>
          <span className="text-right font-semibold tabular-nums">{nf.format(n)}</span>
        </li>
      ))}
    </ul>
  )
}

export function DayChart({ label, days }: { label: string; days: { day: string; count: number; title: string }[] }) {
  const max = Math.max(1, ...days.map((d) => d.count))
  return (
    <div className="flex h-28 items-end gap-px rounded-2xl border border-bordure bg-white p-3" role="img" aria-label={`${label}, maximum ${nf.format(max)} en une journée`}>
      {days.map((d) => (
        <span
          key={d.day}
          title={`${new Date(`${d.day}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} : ${d.title}`}
          className="min-w-0 flex-1 rounded-t-sm bg-vert"
          style={{ height: `${Math.max(d.count > 0 ? 4 : 0, (d.count / max) * 100)}%` }}
        />
      ))}
    </div>
  )
}
