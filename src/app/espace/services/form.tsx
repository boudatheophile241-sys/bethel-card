'use client'

import { ContentForm, ImageInput } from '@/app/espace/contenu/form-kit'
import { Checkbox, Field, PublicationChoice, SelectField, TextArea } from '@/components/ui'
import { SERVICE_ICONS } from '@/lib/content/schemas'
import { saveService } from './actions'

export type ServiceFormData = {
  id: string
  title: string
  description: string | null
  icon: string
  price_label: string | null
  responsible_profile_id: string | null
  publication_status: 'draft' | 'published'
  imageUrl: string | null
}

export function ServiceForm({
  service,
  profiles,
}: {
  service: ServiceFormData | null
  profiles: { id: string; name: string }[]
}) {
  return (
    <ContentForm action={saveService} submitLabel={service ? 'Enregistrer le service' : 'Ajouter le service'}>
      {(state) => (
        <>
          <input type="hidden" name="id" value={service?.id ?? ''} />
          <Field label="Nom du service" name="title" required maxLength={80} defaultValue={service?.title} error={state.errors?.title} />
          <TextArea
            label="Description"
            name="description"
            maxLength={300}
            rows={3}
            defaultValue={service?.description ?? ''}
            hint="300 caractères au maximum. Ce que vous faites, pour qui, et ce qui vous distingue."
            error={state.errors?.description}
          />
          <SelectField label="Icône" name="icon" defaultValue={service?.icon ?? 'wrench'} error={state.errors?.icon}>
            {SERVICE_ICONS.map((icon) => (
              <option key={icon.value} value={icon.value}>
                {icon.label}
              </option>
            ))}
          </SelectField>
          <Field
            label="Prix indicatif"
            name="price_label"
            maxLength={60}
            placeholder="Sur devis, ou : à partir de 850 000 FCFA"
            defaultValue={service?.price_label ?? ''}
            error={state.errors?.price_label}
          />
          <SelectField
            label="Responsable du service"
            name="responsible_profile_id"
            defaultValue={service?.responsible_profile_id ?? ''}
            error={state.errors?.responsible_profile_id}
          >
            <option value="">Aucun (les demandes vont à l’entreprise)</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
          <ImageInput
            name="image"
            label="Photo (facultative)"
            currentUrl={service?.imageUrl}
            hint="JPEG, PNG ou WebP, 10 Mo au maximum. L’image est allégée et sa position GPS retirée."
            error={state.errors?.image}
          />
          {service?.imageUrl ? <Checkbox name="remove_image" label="Retirer la photo actuelle" /> : null}
          <PublicationChoice defaultValue={service?.publication_status ?? 'published'} />
        </>
      )}
    </ContentForm>
  )
}
