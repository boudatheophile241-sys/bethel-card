import { DAYS, type DayKey, type OpeningHours } from '@/lib/content/days'

// Horaires d'ouverture. Le Burkina Faso est à UTC+0 toute l'année, sans heure
// d'été : l'heure locale est l'heure UTC (fuseau Africa/Ouagadougou).

const JS_DAY: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

function frTime(hhmm: string): string {
  const [h, m] = hhmm.split(':')
  return m === '00' ? `${Number(h)} h` : `${Number(h)} h ${m}`
}

export type OpenStatus = { open: boolean; label: string }

/** État à un instant donné (null : horaires non renseignés). */
export function openStatus(hours: OpeningHours | null, now: Date): OpenStatus | null {
  if (!hours) return null
  if (hours.mode === 'always') return { open: true, label: 'Ouvert 24 h/24, 7 j/7' }

  const day = JS_DAY[now.getUTCDay()]
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes()
  const today = hours.days[day] ?? []
  for (const [from, to] of today) {
    if (minutes >= toMinutes(from) && minutes < toMinutes(to)) {
      return { open: true, label: `Ouvert maintenant · ferme à ${frTime(to)}` }
    }
  }
  const later = today.find(([from]) => toMinutes(from) > minutes)
  if (later) return { open: false, label: `Fermé · ouvre à ${frTime(later[0])}` }

  for (let i = 1; i <= 7; i++) {
    const next = JS_DAY[(now.getUTCDay() + i) % 7]
    const ranges = hours.days[next] ?? []
    if (ranges.length > 0) {
      const label = i === 1 ? 'demain' : DAYS.find((d) => d.key === next)!.label.toLowerCase()
      return { open: false, label: `Fermé · ouvre ${label} à ${frTime(ranges[0][0])}` }
    }
  }
  return { open: false, label: 'Fermé' }
}

/** Lignes d'affichage : « Lundi : 8 h – 18 h », jours fermés compris. */
export function hoursLines(hours: OpeningHours | null): string[] {
  if (!hours) return []
  if (hours.mode === 'always') return ['24 h/24, 7 j/7']
  return DAYS.map(({ key, label }) => {
    const ranges = hours.days[key] ?? []
    const text = ranges.length ? ranges.map(([a, b]) => `${frTime(a)} – ${frTime(b)}`).join(', ') : 'fermé'
    return `${label} : ${text}`
  })
}
