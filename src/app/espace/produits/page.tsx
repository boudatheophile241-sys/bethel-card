import { Suspense } from 'react'
import { ContentList, Flash, ListHeader } from '@/app/espace/contenu/list'
import { productPrice } from '@/lib/content/format'
import { getEntitlements, mediaUrls, requireEditor } from '@/lib/content/server'

type Search = Promise<{ message?: string; erreur?: string }>

async function Products({ searchParams }: { searchParams: Search }) {
  const { membership, supabase } = await requireEditor()
  const { message, erreur } = await searchParams
  const [{ data }, entitlements] = await Promise.all([
    supabase
      .from('products')
      .select('id, name, price, price_label, media_id, publication_status')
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
        title="Produits"
        description="Vos kits et matériels avec leur prix. Le visiteur vous écrit sur WhatsApp au sujet d’un produit précis."
        addHref="/espace/produits/nouveau"
        addLabel="Ajouter un produit"
        usage={{
          published: rows.filter((r) => r.publication_status === 'published').length,
          limit: entitlements.limit('max_products'),
          label: 'Produits publiés',
        }}
      />
      <Flash message={message} erreur={erreur} />
      <ContentList
        table="products"
        editBase="/espace/produits"
        empty="Aucun produit pour l’instant. Ajoutez vos kits : composition, photo et prix."
        items={rows.map((r) => ({
          id: r.id as string,
          title: r.name as string,
          subtitle: productPrice(r.price as number | null, r.price_label as string | null),
          status: r.publication_status as 'draft' | 'published',
          thumbUrl: urls.get(r.media_id as string) ?? null,
          icon: 'package' as const,
        }))}
      />
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Products searchParams={searchParams} />
    </Suspense>
  )
}
