// Dates affichées, toujours à l'heure de Ouagadougou.
const timeZone = 'Africa/Ouagadougou'
const day = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeZone })
const dayTime = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone })
const time = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short', timeZone })

export const formatDay = (iso: string) => day.format(new Date(iso))
export const formatDayTime = (iso: string) => dayTime.format(new Date(iso))
export const formatTime = (iso: string) => time.format(new Date(iso))
