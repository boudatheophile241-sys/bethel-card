import { Suspense } from 'react'
import { ContentList, Flash, ListHeader } from '@/app/espace/contenu/list'
import { getEntitlements, mediaUrls, requireEditor } from '@/lib/content/server'

type Search = Promise<{ message?: string; erreur?: string }>

const dateFormat = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' })

async function Projects({ searchParams }: { searchParams: Search }) {
  const { membership, supabase } = await requireEditor()
  const { message, erreur } = await searchParams
  const [{ data }, entitlements] = await Promise.all([
    supabase
      .from('projects')
      .select('id, title, location, completed_on, cover_media_id, publication_status')
      .eq('organization_id', membership.organizationId)
      .is('deleted_at', null)
      .order('position')
      .order('created_at'),
    getEntitlements(supabase, membership.organizationId),
  ])
  const rows = data ?? []
  const urls = await mediaUrls(supabase, rows.map((r) => r.cover_media_id as string | null))

  return (
    <div className="flex flex-col gap-5">
      <ListHeader
        title="Réalisations"
        description="Vos chantiers en photos : la preuve de votre savoir-faire pour un nouveau client."
        addHref="/espace/realisations/nouveau"
        addLabel="Ajouter une réalisation"
        usage={{
          published: rows.filter((r) => r.publication_status === 'published').length,
          limit: entitlements.limit('max_projects'),
          label: 'Réalisations publiées',
        }}
      />
      <Flash message={message} erreur={erreur} />
      <ContentList
        table="projects"
        editBase="/espace/realisations"
        empty="Aucune réalisation pour l’instant. Ajoutez vos chantiers avec quelques photos."
        items={rows.map((r) => ({
          id: r.id as string,
          title: r.title as string,
          subtitle:
            [r.location, r.completed_on ? dateFormat.format(new Date(r.completed_on as string)) : null].filter(Boolean).join(' · ') ||
            null,
          status: r.publication_status as 'draft' | 'published',
          thumbUrl: urls.get(r.cover_media_id as string) ?? null,
          icon: 'image' as const,
        }))}
      />
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Projects searchParams={searchParams} />
    </Suspense>
  )
}
