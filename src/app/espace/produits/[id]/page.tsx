import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { TextLink } from '@/components/ui'
import { getEntitlements, mediaUrls, requireEditor } from '@/lib/content/server'
import { ProductForm } from '../form'

type Params = Promise<{ id: string }>

async function Editor({ params }: { params: Params }) {
  const { id } = await params
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId
  const isNew = id === 'nouveau'
  if (!isNew && !/^[0-9a-f-]{36}$/.test(id)) notFound()

  const [{ data: product }, entitlements] = await Promise.all([
    isNew
      ? Promise.resolve({ data: null })
      : supabase
          .from('products')
          .select('id, name, description, price, price_label, publication_status, media_id')
          .eq('id', id)
          .eq('organization_id', orgId)
          .is('deleted_at', null)
          .maybeSingle(),
    getEntitlements(supabase, orgId),
  ])
  if (!isNew && !product) notFound()
  const urls = await mediaUrls(supabase, [product?.media_id as string | null])

  return (
    <div className="flex flex-col gap-5">
      <TextLink href="/espace/produits" className="text-sm">
        Retour aux produits
      </TextLink>
      <h1 className="font-titre text-2xl font-semibold">{isNew ? 'Nouveau produit' : 'Modifier le produit'}</h1>
      <ProductForm
        canPublish={entitlements.limit('max_products') !== 0}
        product={
          product
            ? {
                id: product.id as string,
                name: product.name as string,
                description: product.description as string | null,
                price: product.price as number | null,
                price_label: product.price_label as string | null,
                publication_status: product.publication_status as 'draft' | 'published',
                imageUrl: urls.get(product.media_id as string) ?? null,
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
