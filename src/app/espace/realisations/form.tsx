'use client'

import { ContentForm, ImageInput } from '@/app/espace/contenu/form-kit'
import { Field, PublicationChoice, SelectField, TextArea } from '@/components/ui'
import { saveProject } from './actions'

export type ProjectFormData = {
  id: string
  title: string
  description: string | null
  category: string | null
  service_id: string | null
  location: string | null
  completed_on: string | null
  publication_status: 'draft' | 'published'
  photos: { id: string; url: string }[]
}

export function ProjectForm({
  project,
  services,
  photoLimit,
}: {
  project: ProjectFormData | null
  services: { id: string; title: string }[]
  photoLimit: number | null
}) {
  return (
    <ContentForm action={saveProject} submitLabel={project ? 'Enregistrer la réalisation' : 'Ajouter la réalisation'}>
      {(state) => (
        <>
          <input type="hidden" name="id" value={project?.id ?? ''} />
          <Field label="Titre" name="title" required maxLength={100} placeholder="Forage et pompage solaire à Koubri" defaultValue={project?.title} error={state.errors?.title} />
          <TextArea
            label="Description"
            name="description"
            maxLength={800}
            rows={4}
            defaultValue={project?.description ?? ''}
            hint="Le besoin du client, ce que vous avez réalisé, le résultat. 800 caractères au maximum."
            error={state.errors?.description}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Service concerné" name="service_id" defaultValue={project?.service_id ?? ''} error={state.errors?.service_id}>
              <option value="">Aucun</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </SelectField>
            <Field label="Catégorie" name="category" maxLength={40} placeholder="Forage" defaultValue={project?.category ?? ''} error={state.errors?.category} />
            <Field label="Lieu" name="location" maxLength={80} placeholder="Burkina Faso" defaultValue={project?.location ?? ''} error={state.errors?.location} />
            <Field label="Date de réalisation" name="completed_on" type="date" defaultValue={project?.completed_on ?? ''} error={state.errors?.completed_on} />
          </div>

          {project && project.photos.length > 0 ? (
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-encre">Photos actuelles</legend>
              <p className="mb-2 text-[13px] text-ardoise">La première photo sert de couverture. Cochez une photo pour la retirer.</p>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {project.photos.map((photo, index) => (
                  <li key={photo.id}>
                    <label className="block cursor-pointer overflow-hidden rounded-xl border border-bordure bg-white has-[:checked]:border-erreur has-[:checked]:opacity-60">
                      {/* eslint-disable-next-line @next/next/no-img-element -- image déjà optimisée (WebP) servie par le stockage */}
                      <img src={photo.url} alt={`Photo ${index + 1}`} className="aspect-square w-full object-cover" />
                      <span className="flex min-h-11 items-center gap-2 px-2 text-[13px]">
                        <input type="checkbox" name="remove_media" value={photo.id} className="h-4 w-4 accent-erreur" />
                        Retirer
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          ) : null}

          <ImageInput
            name="photos"
            label="Ajouter des photos"
            multiple
            hint={`${photoLimit === null ? 'Photos' : `Jusqu’à ${photoLimit} photos par réalisation avec votre offre`}. JPEG, PNG ou WebP, 10 Mo au maximum chacune. Les photos sont allégées et leur position GPS retirée.`}
            error={state.errors?.photos}
          />
          <PublicationChoice defaultValue={project?.publication_status ?? 'published'} />
        </>
      )}
    </ContentForm>
  )
}
