'use client'

import { ContentForm, ImageInput } from '@/app/espace/contenu/form-kit'
import { Checkbox, Field, PublicationChoice, TextArea } from '@/components/ui'
import { saveProduct } from './actions'

export type ProductFormData = {
  id: string
  name: string
  description: string | null
  price: number | null
  price_label: string | null
  publication_status: 'draft' | 'published'
  imageUrl: string | null
}

export function ProductForm({ product, canPublish }: { product: ProductFormData | null; canPublish: boolean }) {
  return (
    <ContentForm action={saveProduct} submitLabel={product ? 'Enregistrer le produit' : 'Ajouter le produit'}>
      {(state) => (
        <>
          <input type="hidden" name="id" value={product?.id ?? ''} />
          <Field label="Nom du produit" name="name" required maxLength={80} placeholder="Kit solaire 3 kW" defaultValue={product?.name} error={state.errors?.name} />
          <TextArea
            label="Description"
            name="description"
            maxLength={500}
            rows={4}
            defaultValue={product?.description ?? ''}
            hint="Composition, puissance, garantie. 500 caractères au maximum."
            error={state.errors?.description}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Mention avant le prix"
              name="price_label"
              maxLength={60}
              placeholder="À partir de"
              defaultValue={product?.price_label ?? ''}
              hint="Ou « Sur devis » sans prix."
              error={state.errors?.price_label}
            />
            <Field
              label="Prix (FCFA)"
              name="price"
              inputMode="numeric"
              placeholder="950 000"
              defaultValue={product?.price?.toString() ?? ''}
              error={state.errors?.price}
            />
          </div>
          <ImageInput
            name="image"
            label="Photo du produit"
            currentUrl={product?.imageUrl}
            hint="JPEG, PNG ou WebP, 10 Mo au maximum. L’image est allégée et sa position GPS retirée."
            error={state.errors?.image}
          />
          {product?.imageUrl ? <Checkbox name="remove_image" label="Retirer la photo actuelle" /> : null}
          {canPublish ? (
            <PublicationChoice defaultValue={product?.publication_status ?? 'published'} />
          ) : (
            <>
              <input type="hidden" name="publication_status" value="draft" />
              <p className="rounded-xl bg-neige px-4 py-3 text-[13px] text-ardoise">
                Les produits sont inclus à partir de l’offre Business. Vous pouvez les préparer en brouillon dès maintenant.
              </p>
            </>
          )}
        </>
      )}
    </ContentForm>
  )
}
