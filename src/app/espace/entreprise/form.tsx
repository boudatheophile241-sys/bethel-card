'use client'

import { useState } from 'react'
import { ContentForm, ImageInput } from '@/app/espace/contenu/form-kit'
import { Checkbox, Field, SelectField, TextArea } from '@/components/ui'
import { DAYS, type OpeningHours } from '@/lib/content/schemas'
import { SECTORS } from '@/lib/validation/schemas'
import { saveOrganization } from './actions'

export type OrganizationFormData = {
  name: string
  slug: string
  sector: string | null
  tagline: string | null
  description: string | null
  about: string | null
  whatsapp: string | null
  phone: string | null
  extra_phones: string[]
  email: string | null
  website_url: string | null
  address: string | null
  city: string | null
  service_area: string | null
  directions_url: string | null
  opening_hours: OpeningHours | null
  key_figures: { value: string; label: string }[]
  logoUrl: string | null
  coverUrl: string | null
}

const local = (n: string | null | undefined) => (n?.startsWith('+226') ? n.slice(4) : (n ?? ''))

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-bordure bg-white p-5 sm:p-6">
      <div>
        <h2 className="font-titre text-lg font-semibold">{title}</h2>
        {hint ? <p className="mt-1 text-[14px] text-ardoise">{hint}</p> : null}
      </div>
      {children}
    </section>
  )
}

function OpeningHoursField({ value, error }: { value: OpeningHours | null; error?: string }) {
  const [mode, setMode] = useState<'none' | 'always' | 'weekly'>(value?.mode ?? 'none')
  const days = value?.mode === 'weekly' ? value.days : {}
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1.5 text-sm font-semibold text-encre">Horaires</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {(
          [
            ['always', '24 h/24, 7 j/7'],
            ['weekly', 'Par jour'],
            ['none', 'Ne pas afficher'],
          ] as const
        ).map(([v, label]) => (
          <label
            key={v}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-bordure bg-white px-3.5 text-[15px] has-[:checked]:border-vert has-[:checked]:bg-brume"
          >
            <input type="radio" name="hours_mode" value={v} checked={mode === v} onChange={() => setMode(v)} className="accent-vert" />
            {label}
          </label>
        ))}
      </div>
      {mode === 'weekly' ? (
        <ul className="flex flex-col divide-y divide-bordure rounded-xl border border-bordure bg-white px-3">
          {DAYS.map((d) => {
            const range = days[d.key]?.[0]
            return (
              <li key={d.key} className="flex flex-wrap items-center gap-3 py-2">
                <label className="flex min-h-11 w-32 items-center gap-2 text-[15px]">
                  <input type="checkbox" name={`day_${d.key}_open`} defaultChecked={Boolean(range) || !value} className="h-5 w-5 accent-vert" />
                  {d.label}
                </label>
                <input type="time" name={`day_${d.key}_from`} defaultValue={range?.[0] ?? '08:00'} aria-label={`${d.label}, ouverture`} className="h-11 rounded-xl border border-bordure px-2" />
                <span className="text-ardoise">à</span>
                <input type="time" name={`day_${d.key}_to`} defaultValue={range?.[1] ?? '18:00'} aria-label={`${d.label}, fermeture`} className="h-11 rounded-xl border border-bordure px-2" />
              </li>
            )
          })}
        </ul>
      ) : null}
      {error ? <p className="text-[13px] font-medium text-erreur">{error}</p> : null}
    </fieldset>
  )
}

export function OrganizationForm({ org }: { org: OrganizationFormData }) {
  return (
    <ContentForm action={saveOrganization} submitLabel="Enregistrer">
      {(state) => (
        <>
          <Section title="Identité" hint="Ce que le visiteur voit en premier.">
            <Field label="Nom de l'entreprise" name="name" required maxLength={120} defaultValue={org.name} error={state.errors?.name} />
            <SelectField label="Secteur d'activité" name="sector" defaultValue={org.sector ?? ''} error={state.errors?.sector}>
              <option value="" disabled>
                Choisir un secteur
              </option>
              {SECTORS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </SelectField>
            <Field
              label="Accroche"
              name="tagline"
              maxLength={80}
              placeholder="Solaire, forage et électricité partout au Burkina Faso"
              defaultValue={org.tagline ?? ''}
              hint="Une phrase sous votre nom, 80 caractères au maximum."
              error={state.errors?.tagline}
            />
            <TextArea
              label="Résumé"
              name="description"
              maxLength={200}
              rows={2}
              defaultValue={org.description ?? ''}
              hint="200 caractères au maximum. Repris dans les aperçus de lien (WhatsApp, Facebook)."
              error={state.errors?.description}
            />
            <TextArea
              label="Présentation"
              name="about"
              maxLength={1500}
              rows={5}
              defaultValue={org.about ?? ''}
              hint="Votre histoire, vos clients, vos engagements. 1 500 caractères au maximum."
              error={state.errors?.about}
            />
            <ImageInput name="logo" label="Logo" currentUrl={org.logoUrl} hint="De préférence carré, sur fond uni. PNG ou JPEG." error={state.errors?.logo} />
            {org.logoUrl ? <Checkbox name="remove_logo" label="Retirer le logo actuel" /> : null}
            <ImageInput name="cover" label="Image de couverture" currentUrl={org.coverUrl} hint="Une belle photo de chantier, en largeur." error={state.errors?.cover} />
            {org.coverUrl ? <Checkbox name="remove_cover" label="Retirer la couverture actuelle" /> : null}
          </Section>

          <Section title="Coordonnées" hint="Les boutons WhatsApp et Appel de votre page utilisent ces numéros.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="WhatsApp" name="whatsapp" type="tel" prefix="+226" inputMode="tel" defaultValue={local(org.whatsapp)} error={state.errors?.whatsapp} />
              <Field label="Téléphone principal" name="phone" type="tel" prefix="+226" inputMode="tel" defaultValue={local(org.phone)} error={state.errors?.phone} />
              <Field label="Autre numéro" name="extra_phone_1" type="tel" prefix="+226" inputMode="tel" defaultValue={local(org.extra_phones[0])} error={state.errors?.extra_phone_1} />
              <Field label="Autre numéro" name="extra_phone_2" type="tel" prefix="+226" inputMode="tel" defaultValue={local(org.extra_phones[1])} error={state.errors?.extra_phone_2} />
            </div>
            <Field label="E-mail" name="email" type="email" maxLength={254} defaultValue={org.email ?? ''} error={state.errors?.email} />
            <Field label="Site web" name="website_url" type="url" maxLength={500} placeholder="https://" defaultValue={org.website_url ?? ''} error={state.errors?.website_url} />
          </Section>

          <Section title="Adresse et horaires">
            <Field label="Adresse" name="address" maxLength={200} placeholder="Non loin de l'échangeur de l'Est" defaultValue={org.address ?? ''} error={state.errors?.address} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Ville" name="city" maxLength={80} defaultValue={org.city ?? ''} error={state.errors?.city} />
              <Field label="Zone d'intervention" name="service_area" maxLength={120} placeholder="Tout le Burkina Faso" defaultValue={org.service_area ?? ''} error={state.errors?.service_area} />
            </div>
            <Field
              label="Lien d'itinéraire"
              name="directions_url"
              type="url"
              maxLength={500}
              placeholder="https://maps.app.goo.gl/…"
              defaultValue={org.directions_url ?? ''}
              hint="Facultatif : le lien de partage de votre position dans Google Maps."
              error={state.errors?.directions_url}
            />
            <OpeningHoursField value={org.opening_hours} error={state.errors?.hours} />
          </Section>

          <Section title="Chiffres clés" hint="Jusqu'à quatre chiffres réels : années d'expérience, chantiers réalisés…">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="grid grid-cols-[7rem_1fr] gap-2">
                <Field label={`Valeur ${i + 1}`} name={`figure_${i}_value`} maxLength={20} placeholder="10 ans" defaultValue={org.key_figures[i]?.value ?? ''} />
                <Field label={`Libellé ${i + 1}`} name={`figure_${i}_label`} maxLength={40} placeholder="d'expérience" defaultValue={org.key_figures[i]?.label ?? ''} />
              </div>
            ))}
            {state.errors?.figures ? <p className="text-[13px] font-medium text-erreur">{state.errors.figures}</p> : null}
          </Section>
        </>
      )}
    </ContentForm>
  )
}
