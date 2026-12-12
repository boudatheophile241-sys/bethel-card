'use client'

import { startTransition, useActionState, useState } from 'react'
import { Alert, Field, PrimaryButton, SelectField } from '@/components/ui'
import { SECTORS } from '@/lib/validation/schemas'
import { slugify } from '@/lib/validation/slug'
import { createOrganization, type CreateOrganizationState } from './actions'

const initial: CreateOrganizationState = {}

export function CreateOrganizationForm() {
  const [state, action, pending] = useActionState(createOrganization, initial)
  const [name, setName] = useState(state.values?.name ?? '')
  const [slug, setSlug] = useState(state.values?.slug ?? '')
  const [slugEdited, setSlugEdited] = useState(Boolean(state.values?.slug))
  // Champs contrôlés : React réinitialise le formulaire après l'action ; sans
  // cela, une erreur de validation effacerait le secteur ou le numéro saisis.
  const [kind, setKind] = useState(state.values?.kind ?? 'company')
  const [sector, setSector] = useState(state.values?.sector ?? '')
  const [whatsapp, setWhatsapp] = useState(state.values?.whatsapp ?? '')

  return (
    <form
      // Envoi manuel : avec action={…} seul, React vide le formulaire après
      // l'envoi et une liste déroulante perd sa valeur en cas d'erreur.
      // L'action reste déclarée : avant l'hydratation, l'envoi part en POST à
      // l'action serveur, jamais en GET (le numéro ne finit pas dans l'adresse).
      action={action}
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        startTransition(() => action(data))
      }}
      className="flex flex-col gap-4"
      noValidate
    >
      {state.message ? <Alert>{state.message}</Alert> : null}

      <Field
        label="Nom de l'entreprise"
        name="name"
        required
        autoComplete="organization"
        value={name}
        onChange={(e) => {
          setName(e.target.value)
          if (!slugEdited) setSlug(slugify(e.target.value))
        }}
        error={state.errors?.name}
      />

      <Field
        label="Adresse de votre page"
        name="slug"
        required
        prefix="bethelcard.com/"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        value={slug}
        onChange={(e) => {
          setSlugEdited(true)
          setSlug(e.target.value.toLowerCase())
        }}
        error={state.errors?.slug}
        hint="Lettres minuscules, chiffres et tirets. Elle figurera sur vos cartes et supports."
      />

      <SelectField label="Type de structure" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} error={state.errors?.kind}>
        <option value="company">Entreprise</option>
        <option value="individual">Indépendant</option>
      </SelectField>

      <SelectField label="Secteur d'activité" name="sector" value={sector} onChange={(e) => setSector(e.target.value)} error={state.errors?.sector}>
        <option value="" disabled>
          Choisir un secteur
        </option>
        {SECTORS.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </SelectField>

      <Field
        label="Numéro WhatsApp de l'entreprise"
        name="whatsapp"
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        required
        prefix="+226"
        value={whatsapp}
        onChange={(e) => setWhatsapp(e.target.value)}
        error={state.errors?.whatsapp}
        hint="Vos clients vous écriront sur ce numéro."
      />

      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Création de la page…' : 'Créer ma page'}
      </PrimaryButton>
      <p className="text-center text-[13px] text-ardoise">
        Essai gratuit de 14 jours de l&apos;offre Business, sans moyen de paiement.
      </p>
    </form>
  )
}
