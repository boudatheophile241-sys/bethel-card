import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { cacheLife, cacheTag } from 'next/cache'
import { publicEnv } from '@/lib/env'
import { SLUG_MAX, SLUG_PATTERN } from '@/lib/validation/slug'
import type { OpeningHours } from '@/lib/content/days'
import type { RawLayout } from '@/lib/studio/layout'

// Lecture des pages publiques (ADR 0014). Les règles de visibilité (publié,
// quotas, version minimale, suspension) sont appliquées par les fonctions SQL
// get_public_page / get_public_project : ici, on ne fait que lire et mettre
// en cache. Aucun cookie : le client est anonyme, comme un visiteur.

export type PublicOrgBase = {
  id: string
  slug: string
  name: string
  whatsapp: string | null
  phone: string | null
  logo: string | null
  verified: boolean
  is_demo: boolean
  indexable: boolean
}

export type PublicOrgFull = PublicOrgBase & {
  sector: string | null
  tagline: string | null
  description: string | null
  about: string | null
  key_figures: { value: string; label: string }[] | null
  extra_phones: string[] | null
  email: string | null
  website_url: string | null
  address: string | null
  city: string | null
  service_area: string | null
  directions_url: string | null
  opening_hours: OpeningHours | null
  cover: string | null
}

export type PublicService = {
  id: string
  title: string
  description: string | null
  icon: string | null
  price_label: string | null
  image: string | null
}

export type PublicProduct = {
  id: string
  name: string
  description: string | null
  price: number | null
  price_label: string | null
  image: string | null
}

export type PublicProjectCard = {
  id: string
  title: string
  category: string | null
  location: string | null
  completed_on: string | null
  cover: string | null
  photo_count: number
}

export type PublicMember = {
  slug: string
  first_name: string
  last_name: string
  job_title: string | null
  department: string | null
  department_position: number | null
  photo: string | null
  phone: string | null
  whatsapp: string | null
  email: string | null
  bio: string | null
  has_own_page: boolean
}

export type PublicPage =
  | { state: 'suspended'; org: { id: string; slug: string; name: string } }
  | { state: 'minimal'; org: PublicOrgBase }
  | {
      state: 'full'
      org: PublicOrgFull
      services: PublicService[]
      products: PublicProduct[]
      projects: PublicProjectCard[]
      team: PublicMember[]
      /** Mise en page publiée dans le Studio ; null si rien n'est publié. */
      layout: RawLayout
      /** Blocs permis par l'offre, pour la mise en page par défaut. */
      studio_blocks: 'all' | 'essentials' | 'none' | null
      theme_level?: 'none' | 'basic' | 'advanced' | 'brand' | null
      remove_branding?: boolean
      /** Médias cités par les blocs Galerie et Documents de la mise en page. */
      layout_media?: Record<string, LayoutMedia>
      /** Formulaire de devis ouvert : offre, page complète, adresse du propriétaire confirmée (Q 25). */
      accepts_leads?: boolean
    }

export type LayoutMedia = { path: string; mime: string; size: number; width: number | null; height: number | null; alt: string | null }

export type PublicProject = {
  id: string
  title: string
  description: string | null
  category: string | null
  location: string | null
  completed_on: string | null
  service: string | null
  photos: { path: string; width: number | null; height: number | null; alt: string | null }[]
}

export function anonClient() {
  const env = publicEnv()
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

/** Adresse plausible : évite une requête pour /favicon.png, /wp-admin, etc. */
export function normalizeSlug(raw: string): string | null {
  const slug = decodeURIComponent(raw).toLowerCase()
  return slug.length <= SLUG_MAX && SLUG_PATTERN.test(slug) ? slug : null
}

export async function getPublicPage(slug: string): Promise<PublicPage | null> {
  'use cache'
  const { data, error } = await anonClient().rpc('get_public_page', { p_slug: slug })
  if (error) throw new Error(`get_public_page: ${error.message}`)
  const page = (data ?? null) as PublicPage | null
  if (!page) {
    // Une adresse inconnue peut être créée d'une minute à l'autre.
    cacheLife('minutes')
    return null
  }
  // Une heure au plus : l'expiration d'une offre est prise en compte même sans
  // publication. Toute modification du contenu invalide l'étiquette aussitôt.
  cacheLife('hours')
  cacheTag(`org:${page.org.id}`)
  return page
}

export async function getPublicProject(slug: string, projectId: string): Promise<PublicProject | null> {
  'use cache'
  const page = await getPublicPage(slug)
  if (!page || page.state !== 'full') {
    cacheLife('minutes')
    return null
  }
  cacheLife('hours')
  cacheTag(`org:${page.org.id}`)
  const { data, error } = await anonClient().rpc('get_public_project', { p_slug: slug, p_project: projectId })
  if (error) throw new Error(`get_public_project: ${error.message}`)
  return (data ?? null) as PublicProject | null
}

export function mediaUrl(path: string | null): string | null {
  if (!path) return null
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/public-media/${path}`
}

export function siteUrl(path = ''): string {
  return `${publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')}${path}`
}
