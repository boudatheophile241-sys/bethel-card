import { Suspense } from 'react'
import { isIconName } from '@/components/icons'
import { ContentList, Flash, ListHeader } from '@/app/espace/contenu/list'
import { getEntitlements, mediaUrls, requireEditor } from '@/lib/content/server'

type Search = Promise<{ message?: string; erreur?: string }>

async function Services({ searchParams }: { searchParams: Search }) {
  const { membership, supabase } = await requireEditor()
  const { message, erreur } = await searchParams
  const [{ data }, entitlements] = await Promise.all([
    supabase
      .from('services')
      .select('id, title, price_label, icon, media_id, publication_status')
      .eq('organization_id', membership.organizationId)
      .is('deleted_at', null)
      .order('position')
      .order('created_at'),
    getEntitlements(supabase, membership.organizationId),
  ])
  const rows = data ?? []
  const urls = await mediaUrls(supabase, rows.map((r) => r.media_id as string | null))

  return (
    <div className="flex flex-col gap-5">
      <ListHeader
        title="Services"
        description="Ce que votre entreprise propose. Chaque service a son bouton de demande sur votre page."
        addHref="/espace/services/nouveau"
        addLabel="Ajouter un service"
        usage={{
          published: rows.filter((r) => r.publication_status === 'published').length,
          limit: entitlements.limit('max_services'),
          label: 'Services publiés',
        }}
      />
      <Flash message={message} erreur={erreur} />
      <ContentList
        table="services"
        editBase="/espace/services"
        empty="Aucun service pour l’instant. Ajoutez vos domaines d’intervention : forage, installation solaire, maintenance…"
        items={rows.map((r) => ({
          id: r.id as string,
          title: r.title as string,
          subtitle: r.price_label as string | null,
          status: r.publication_status as 'draft' | 'published',
          thumbUrl: urls.get(r.media_id as string) ?? null,
          icon: isIconName(r.icon as string) ? (r.icon as 'sun') : 'wrench',
        }))}
      />
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Services searchParams={searchParams} />
    </Suspense>
  )
}
