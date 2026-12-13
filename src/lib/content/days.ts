// Jours de la semaine et forme des horaires, sans dépendance : importable par
// le code envoyé au navigateur (pages publiques) sans y embarquer Zod.

export const DAYS = [
  { key: 'mon', label: 'Lundi' },
  { key: 'tue', label: 'Mardi' },
  { key: 'wed', label: 'Mercredi' },
  { key: 'thu', label: 'Jeudi' },
  { key: 'fri', label: 'Vendredi' },
  { key: 'sat', label: 'Samedi' },
  { key: 'sun', label: 'Dimanche' },
] as const

export type DayKey = (typeof DAYS)[number]['key']

export type OpeningHours =
  | { mode: 'always' }
  | { mode: 'weekly'; days: Partial<Record<DayKey, [string, string][]>> }
