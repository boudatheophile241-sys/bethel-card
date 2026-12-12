'use client'

import { ContentForm, ImageInput } from '@/app/espace/contenu/form-kit'
import { Checkbox, Field, PublicationChoice, SelectField, TextArea } from '@/components/ui'
import { saveProfile } from './actions'

export type ProfileFormData = {
  id: string
  first_name: string
  last_name: string
  slug: string
  job_title: string | null
  department_id: string | null
  phone: string | null
  whatsapp: string | null
  email: string | null
  bio: string | null
  has_own_page: boolean
  receives_leads: boolean
  publication_status: 'draft' | 'published'
  photoUrl: string | null
}

const local = (n: string | null) => (n?.startsWith('+226') ? n.slice(4) : (n ?? ''))

export function ProfileForm({
  profile,
  departments,
  orgSlug,
}: {
  profile: ProfileFormData | null
  departments: { id: string; name: string }[]
  orgSlug: string
}) {
  return (
    <ContentForm action={saveProfile} submitLabel={profile ? 'Enregistrer la fiche' : 'Ajouter la fiche'}>
      {(state) => (
        <>
          <input type="hidden" name="id" value={profile?.id ?? ''} />
          <ImageInput
            name="photo"
            label="Photo"
            round
            currentUrl={profile?.photoUrl}
            hint="Facultative. Sans photo, une icône s’affiche à la place."
            error={state.errors?.photo}
          />
          {profile?.photoUrl ? <Checkbox name="remove_photo" label="Retirer la photo actuelle" /> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Prénom" name="first_name" required maxLength={60} defaultValue={profile?.first_name} error={state.errors?.first_name} />
            <Field label="Nom" name="last_name" required maxLength={60} defaultValue={profile?.last_name} error={state.errors?.last_name} />
          </div>
          <Field label="Fonction" name="job_title" maxLength={80} placeholder="Responsable commerciale" defaultValue={profile?.job_title ?? ''} error={state.errors?.job_title} />
          <SelectField label="Département" name="department_id" defaultValue={profile?.department_id ?? ''} error={state.errors?.department_id}>
            <option value="">Aucun département</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </SelectField>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="WhatsApp" name="whatsapp" type="tel" prefix="+226" inputMode="tel" defaultValue={local(profile?.whatsapp ?? null)} error={state.errors?.whatsapp} />
            <Field label="Téléphone" name="phone" type="tel" prefix="+226" inputMode="tel" defaultValue={local(profile?.phone ?? null)} error={state.errors?.phone} />
          </div>
          <Field label="E-mail" name="email" type="email" maxLength={254} defaultValue={profile?.email ?? ''} error={state.errors?.email} />
          <TextArea label="Présentation" name="bio" maxLength={500} rows={3} defaultValue={profile?.bio ?? ''} hint="500 caractères au maximum." error={state.errors?.bio} />
          <Field
            label="Adresse de la fiche"
            name="slug"
            prefix={`bethelcard.com/${orgSlug}/`}
            maxLength={60}
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={profile?.slug ?? ''}
            hint="Laissez vide pour la créer à partir du nom."
            error={state.errors?.slug}
          />
          <Checkbox
            name="has_own_page"
            label="Page personnelle"
            hint="La fiche a sa propre adresse, avec un bouton « Enregistrer le contact »."
            defaultChecked={profile?.has_own_page ?? true}
          />
          <Checkbox
            name="receives_leads"
            label="Reçoit les demandes de clients"
            hint="Les demandes de devis pourront lui être adressées (étape Demandes)."
            defaultChecked={profile?.receives_leads ?? false}
          />
          <PublicationChoice defaultValue={profile?.publication_status ?? 'published'} />
        </>
      )}
    </ContentForm>
  )
}
