import { z } from 'zod'
import { SECTORS } from '@/lib/validation/schemas'
import { slugify } from '@/lib/validation/slug'

// Schémas du contenu de la page entreprise (étape 2a). Ils font foi dans les
// actions serveur ; la base revérifie longueurs, formats et quotas.
// Sécurité du contenu (CLAUDE.md § 3) : aucun HTML (tout est rendu comme du
// texte), liens limités à https (les liens tel, mailto et wa.me sont fabriqués
// par l'application à partir des numéros et adresses validés).

/** Texte facultatif : espaces retirés, chaîne vide → null. */
export function optionalText(max: number) {
  return z
    .string()
    .trim()
    .max(max, `${max} caractères au maximum.`)
    .transform((v) => (v === '' ? null : v))
}

export function requiredText(max: number, min = 1) {
  return z
    .string()
    .trim()
    .min(min, min === 1 ? 'Champ obligatoire.' : `${min} caractères au minimum.`)
    .max(max, `${max} caractères au maximum.`)
}

/** Numéro burkinabè facultatif, normalisé en +226XXXXXXXX. */
export const optionalPhoneBf = z
  .string()
  .transform((v) => v.replace(/[\s.\-()]/g, ''))
  .transform((v) => (v.startsWith('00226') ? `+${v.slice(2)}` : v))
  .transform((v) => (/^[0-9]{8}$/.test(v) ? `+226${v}` : v))
  .pipe(
    z.union([
      z.literal('').transform(() => null),
      z.string().regex(/^\+226[0-9]{8}$/, 'Numéro invalide : 8 chiffres, par exemple 70 11 22 33.'),
    ]),
  )

/** Lien facultatif : https uniquement, pas d'identifiants dans l'adresse. */
export const optionalHttpsUrl = z
  .string()
  .trim()
  .max(500, '500 caractères au maximum.')
  .transform((v) => (v !== '' && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? `https://${v}` : v))
  .pipe(
    z.union([
      z.literal('').transform(() => null),
      z.string().refine((v) => {
        try {
          const url = new URL(v)
          return url.protocol === 'https:' && !url.username && !url.password && url.hostname.includes('.')
        } catch {
          return false
        }
      }, 'Lien invalide : seules les adresses https:// sont acceptées.'),
    ]),
  )

export const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Adresse e-mail trop longue.')
  .pipe(z.union([z.literal('').transform(() => null), z.email('Adresse e-mail invalide.')]))

export const publicationSchema = z.enum(['draft', 'published'], { message: 'Statut invalide.' })

const optionalUuid = z
  .string()
  .trim()
  .pipe(z.union([z.literal('').transform(() => null), z.uuid('Choix invalide.')]))

const checkbox = z
  .union([z.literal('on'), z.literal('true'), z.literal('')])
  .optional()
  .transform((v) => v === 'on' || v === 'true')

// ------------------------------------------------------------------ services
export const SERVICE_ICONS = [
  { value: 'sun', label: 'Soleil (solaire)' },
  { value: 'droplet', label: 'Goutte (eau)' },
  { value: 'drill', label: 'Foreuse' },
  { value: 'pump', label: 'Pompe' },
  { value: 'bolt', label: 'Éclair (électricité)' },
  { value: 'bulb', label: 'Ampoule (éclairage)' },
  { value: 'wrench', label: 'Clé (maintenance)' },
  { value: 'package', label: 'Carton (vente de matériel)' },
  { value: 'truck', label: 'Camion (livraison)' },
  { value: 'building', label: 'Bâtiment' },
  { value: 'leaf', label: 'Feuille (environnement)' },
  { value: 'shield', label: 'Bouclier (sécurité)' },
] as const

export const serviceSchema = z.object({
  title: requiredText(80),
  description: optionalText(300),
  icon: z.enum(SERVICE_ICONS.map((i) => i.value) as [string, ...string[]], { message: 'Choisissez une icône.' }),
  price_label: optionalText(60),
  responsible_profile_id: optionalUuid,
  publication_status: publicationSchema,
})

// ------------------------------------------------------------------ produits
/** Prix en francs CFA : chiffres, espaces acceptés (« 1 200 000 »). */
export const optionalPriceXof = z
  .string()
  .transform((v) => v.replace(/[\s  .]/g, '').replace(/fcfa$/i, ''))
  .pipe(
    z.union([
      z.literal('').transform(() => null),
      z
        .string()
        .regex(/^[0-9]{1,10}$/, 'Prix invalide : un nombre en FCFA, par exemple 950 000.')
        .transform(Number)
        .pipe(z.number().int().max(1_000_000_000, 'Prix trop élevé.')),
    ]),
  )

export const productSchema = z.object({
  name: requiredText(80),
  description: optionalText(500),
  price: optionalPriceXof,
  price_label: optionalText(60),
  publication_status: publicationSchema,
})

// -------------------------------------------------------------------- équipe
// Mêmes mots réservés que la base (sous-adresses de la page entreprise).
export const RESERVED_PROFILE_SLUGS = [
  'devis', 'realisations', 'signaler', 'services', 'produits', 'equipe', 'qr', 'admin', 'api', 'contact',
] as const

export const departmentSchema = z.object({ name: requiredText(60) })

export const profileSchema = z
  .object({
    first_name: requiredText(60),
    last_name: requiredText(60),
    slug: z.string().trim().toLowerCase(),
    job_title: optionalText(80),
    department_id: optionalUuid,
    phone: optionalPhoneBf,
    whatsapp: optionalPhoneBf,
    email: optionalEmail,
    bio: optionalText(500),
    has_own_page: checkbox,
    receives_leads: checkbox,
    publication_status: publicationSchema,
  })
  .transform((v) => ({ ...v, slug: v.slug === '' ? slugify(`${v.first_name} ${v.last_name}`).slice(0, 60) : v.slug }))
  .superRefine((v, ctx) => {
    if (!/^[a-z0-9](-?[a-z0-9])*$/.test(v.slug) || v.slug.length < 2 || v.slug.length > 60) {
      ctx.addIssue({
        code: 'custom',
        path: ['slug'],
        message: 'Adresse invalide : lettres minuscules, chiffres et tirets, 2 à 60 caractères.',
      })
    } else if ((RESERVED_PROFILE_SLUGS as readonly string[]).includes(v.slug)) {
      ctx.addIssue({ code: 'custom', path: ['slug'], message: 'Cette adresse est réservée. Choisissez-en une autre.' })
    }
  })

// -------------------------------------------------------------- réalisations
export const projectSchema = z.object({
  title: requiredText(100),
  description: optionalText(800),
  category: optionalText(40),
  service_id: optionalUuid,
  location: optionalText(80),
  completed_on: z
    .string()
    .trim()
    .pipe(
      z.union([
        z.literal('').transform(() => null),
        z.iso.date('Date invalide.').refine((d) => d >= '1990-01-01' && d <= '2100-01-01', 'Date invalide.'),
      ]),
    ),
  publication_status: publicationSchema,
})

// ------------------------------------------------------------------ horaires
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

const time = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, 'Heure invalide (format 08:00).')

/** Horaires stockés : 24 h/24, ou par jour avec deux plages au plus. */
export const openingHoursSchema = z.union([
  z.object({ mode: z.literal('always') }),
  z.object({
    mode: z.literal('weekly'),
    days: z.partialRecord(
      z.enum(DAYS.map((d) => d.key) as [DayKey, ...DayKey[]]),
      z
        .array(z.tuple([time, time]).refine(([a, b]) => a < b, 'La fermeture doit suivre l’ouverture.'))
        .max(2),
    ),
  }),
])

export type OpeningHours = z.infer<typeof openingHoursSchema>

/** Lit les horaires du formulaire (une plage par jour dans l'interface v1). */
export function parseOpeningHours(form: FormData): { value: OpeningHours | null; error?: string } {
  const mode = form.get('hours_mode')
  if (mode === 'none' || mode === null) return { value: null }
  if (mode === 'always') return { value: { mode: 'always' } }
  const days: Partial<Record<DayKey, [string, string][]>> = {}
  for (const d of DAYS) {
    if (form.get(`day_${d.key}_open`) !== 'on') continue
    const from = String(form.get(`day_${d.key}_from`) ?? '')
    const to = String(form.get(`day_${d.key}_to`) ?? '')
    days[d.key] = [[from, to]]
  }
  const parsed = openingHoursSchema.safeParse({ mode: 'weekly', days })
  if (!parsed.success) return { value: null, error: `Horaires : ${parsed.error.issues[0]?.message ?? 'invalides.'}` }
  return { value: parsed.data }
}

// ------------------------------------------------------------ chiffres clés
export const keyFiguresSchema = z
  .array(z.object({ value: requiredText(20), label: requiredText(40) }))
  .max(4, 'Quatre chiffres clés au maximum.')

export function parseKeyFigures(form: FormData) {
  const figures: { value: string; label: string }[] = []
  for (let i = 0; i < 4; i += 1) {
    const value = String(form.get(`figure_${i}_value`) ?? '').trim()
    const label = String(form.get(`figure_${i}_label`) ?? '').trim()
    if (value || label) figures.push({ value, label })
  }
  return keyFiguresSchema.safeParse(figures)
}

// --------------------------------------------------------------- entreprise
export const organizationInfoSchema = z.object({
  name: requiredText(120, 2),
  sector: z.enum(SECTORS, { message: 'Choisissez un secteur.' }),
  tagline: optionalText(80),
  description: optionalText(200),
  about: optionalText(1500),
  whatsapp: optionalPhoneBf,
  phone: optionalPhoneBf,
  extra_phone_1: optionalPhoneBf,
  extra_phone_2: optionalPhoneBf,
  email: optionalEmail,
  website_url: optionalHttpsUrl,
  address: optionalText(200),
  city: optionalText(80),
  service_area: optionalText(120),
  directions_url: optionalHttpsUrl,
})
