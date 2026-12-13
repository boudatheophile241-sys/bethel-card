import 'server-only'
import type { Membership } from '@/lib/auth/guards'
import { getEntitlements } from '@/lib/content/server'
import { createClient } from '@/lib/supabase/server'
import { DEFAULT_PAGE_DOCUMENT } from './defaults'
import type { StudioRights } from './rights'
import { ESSENTIAL_BLOCKS, pageDocumentSchema, type PageDocument } from './schema'

type Supabase = Awaited<ReturnType<typeof createClient>>

export type StudioState = {
  doc: PageDocument
  /** 0 : aucun brouillon enregistré. */
  revision: number
  /** Document du brouillon invalide (schéma) : on repart de la mise en page par défaut. */
  recovered: boolean
  published: { version: number; at: string } | null
  /** Le brouillon diffère de la version en ligne. */
  dirty: boolean
  versions: { id: string; version: number; at: string }[]
  rights: StudioRights
}

export async function studioRights(supabase: Supabase, organizationId: string): Promise<StudioRights> {
  const e = await getEntitlements(supabase, organizationId)
  const blocks = e.value('studio_blocks')
  const theme = e.value('theme_level')
  return {
    blocks: blocks === 'all' || blocks === 'essentials' ? blocks : 'none',
    themeLevel: theme === 'basic' || theme === 'advanced' || theme === 'brand' ? theme : 'none',
    removeBranding: e.value('remove_branding') === true,
    versionHistory: e.value('version_history') === true,
  }
}

function defaultDoc(rights: StudioRights): PageDocument {
  if (rights.blocks === 'all') return DEFAULT_PAGE_DOCUMENT
  return { ...DEFAULT_PAGE_DOCUMENT, blocks: DEFAULT_PAGE_DOCUMENT.blocks.filter((b) => ESSENTIAL_BLOCKS.includes(b.type)) }
}

function toDoc(row: { schema_version: number; theme: unknown; blocks: unknown } | null) {
  if (!row) return null
  const parsed = pageDocumentSchema.safeParse({ schemaVersion: row.schema_version, theme: row.theme, blocks: row.blocks })
  return parsed.success ? parsed.data : undefined
}

/** État du Studio de l'organisation courante (lecture soumise à la RLS). */
export async function loadStudio(membership: Membership): Promise<StudioState> {
  const supabase = await createClient()
  const org = membership.organizationId
  const [{ data: page }, rights] = await Promise.all([
    supabase.from('pages').select('id, published_version_id, published_at').eq('organization_id', org).eq('kind', 'organization').maybeSingle(),
    studioRights(supabase, org),
  ])
  const [{ data: draft }, { data: versions }] = page
    ? await Promise.all([
        supabase.from('page_drafts').select('schema_version, theme, blocks, revision').eq('page_id', page.id).maybeSingle(),
        supabase.from('page_versions').select('id, version_number, published_at, schema_version, theme, blocks').eq('page_id', page.id).order('version_number', { ascending: false }).limit(20),
      ])
    : [{ data: null }, { data: null }]

  const parsed = toDoc(draft)
  const doc = parsed ?? defaultDoc(rights)
  const current = (versions ?? []).find((v) => v.id === page?.published_version_id)
  const live = current ? toDoc(current) : null
  return {
    doc,
    revision: (draft?.revision as number | undefined) ?? 0,
    recovered: parsed === undefined,
    published: current ? { version: current.version_number as number, at: current.published_at as string } : null,
    dirty: !live || JSON.stringify(live) !== JSON.stringify(doc),
    versions: (versions ?? []).map((v) => ({ id: v.id as string, version: v.version_number as number, at: v.published_at as string })),
    rights,
  }
}
