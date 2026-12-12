import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { TextLink } from '@/components/ui'
import { getEntitlements, mediaUrls, requireEditor } from '@/lib/content/server'
import { ProjectForm } from '../form'

type Params = Promise<{ id: string }>

async function Editor({ params }: { params: Params }) {
  const { id } = await params
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId
  const isNew = id === 'nouveau'
  if (!isNew && !/^[0-9a-f-]{36}$/.test(id)) notFound()

  const [{ data: project }, { data: services }, { data: links }, entitlements] = await Promise.all([
    isNew
      ? Promise.resolve({ data: null })
      : supabase
          .from('projects')
          .select('id, title, description, category, service_id, location, completed_on, publication_status')
          .eq('id', id)
          .eq('organization_id', orgId)
          .is('deleted_at', null)
          .maybeSingle(),
    supabase.from('services').select('id, title').eq('organization_id', orgId).is('deleted_at', null).order('position'),
    isNew
      ? Promise.resolve({ data: [] })
      : supabase.from('project_media').select('media_id').eq('project_id', id).eq('organization_id', orgId).order('position'),
    getEntitlements(supabase, orgId),
  ])
  if (!isNew && !project) notFound()
  const mediaIds = (links ?? []).map((l) => l.media_id as string)
  const urls = await mediaUrls(supabase, mediaIds)

  return (
    <div className="flex flex-col gap-5">
      <TextLink href="/espace/realisations" className="text-sm">
        Retour aux réalisations
      </TextLink>
      <h1 className="font-titre text-2xl font-semibold">{isNew ? 'Nouvelle réalisation' : 'Modifier la réalisation'}</h1>
      <ProjectForm
        photoLimit={entitlements.limit('max_project_photos')}
        services={(services ?? []).map((s) => ({ id: s.id as string, title: s.title as string }))}
        project={
          project
            ? {
                id: project.id as string,
                title: project.title as string,
                description: project.description as string | null,
                category: project.category as string | null,
                service_id: project.service_id as string | null,
                location: project.location as string | null,
                completed_on: project.completed_on as string | null,
                publication_status: project.publication_status as 'draft' | 'published',
                photos: mediaIds.flatMap((mid) => (urls.has(mid) ? [{ id: mid, url: urls.get(mid) as string }] : [])),
              }
            : null
        }
      />
    </div>
  )
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Editor params={params} />
    </Suspense>
  )
}
