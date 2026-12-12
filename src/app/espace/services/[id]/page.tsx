import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { TextLink } from '@/components/ui'
import { mediaUrls, requireEditor } from '@/lib/content/server'
import { ServiceForm } from '../form'

type Params = Promise<{ id: string }>

async function Editor({ params }: { params: Params }) {
  const { id } = await params
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId
  const isNew = id === 'nouveau'
  if (!isNew && !/^[0-9a-f-]{36}$/.test(id)) notFound()

  const [{ data: service }, { data: profiles }] = await Promise.all([
    isNew
      ? Promise.resolve({ data: null })
      : supabase
          .from('services')
          .select('id, title, description, icon, price_label, responsible_profile_id, publication_status, media_id')
          .eq('id', id)
          .eq('organization_id', orgId)
          .is('deleted_at', null)
          .maybeSingle(),
    supabase
      .from('member_profiles')
      .select('id, first_name, last_name')
      .eq('organization_id', orgId)
      .is('deleted_at', null)
      .order('position'),
  ])
  if (!isNew && !service) notFound()
  const urls = await mediaUrls(supabase, [service?.media_id as string | null])

  return (
    <div className="flex flex-col gap-5">
      <TextLink href="/espace/services" className="text-sm">
        Retour aux services
      </TextLink>
      <h1 className="font-titre text-2xl font-semibold">{isNew ? 'Nouveau service' : 'Modifier le service'}</h1>
      <ServiceForm
        service={
          service
            ? {
                id: service.id as string,
                title: service.title as string,
                description: service.description as string | null,
                icon: service.icon as string,
                price_label: service.price_label as string | null,
                responsible_profile_id: service.responsible_profile_id as string | null,
                publication_status: service.publication_status as 'draft' | 'published',
                imageUrl: urls.get(service.media_id as string) ?? null,
              }
            : null
        }
        profiles={(profiles ?? []).map((p) => ({ id: p.id as string, name: `${p.first_name} ${p.last_name}` }))}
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
