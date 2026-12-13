'use client'

import { useState } from 'react'
import { ContentForm, type FormState } from '@/app/espace/contenu/form-kit'
import { Field, SelectField } from '@/components/ui'
import { TARGETS, type SupportTarget } from '@/lib/supports/labels'

type Action = (prev: FormState, formData: FormData) => Promise<FormState>

export type ProfileOption = { id: string; name: string }

/** Nom et destination d'un support (activation et modification). */
export function SupportForm({
  action,
  submitLabel,
  hidden,
  defaults,
  profiles,
}: {
  action: Action
  submitLabel: string
  hidden: Record<string, string>
  defaults: { label: string; target_kind: SupportTarget; target_profile_id: string | null }
  profiles: ProfileOption[]
}) {
  const [target, setTarget] = useState<SupportTarget>(defaults.target_kind)
  return (
    <ContentForm action={action} submitLabel={submitLabel}>
      {(state) => (
        <>
          {Object.entries(hidden).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <Field
            label="Nom du support"
            name="label"
            defaultValue={defaults.label}
            maxLength={80}
            required
            error={state.errors?.label}
            hint="L’emplacement, pour le retrouver : « Kakemono de l’accueil », « Véhicule 01 », « Carte de Moussa »."
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold text-encre">Quand on scanne ce support, il ouvre…</legend>
            {TARGETS.map((t) => {
              const disabled = t.value === 'profile_page' && profiles.length === 0
              return (
                <label
                  key={t.value}
                  className={`flex min-h-11 items-center gap-3 rounded-xl border border-bordure bg-white px-3.5 py-2.5 has-[:checked]:border-vert has-[:checked]:bg-brume ${
                    disabled ? 'opacity-60' : 'cursor-pointer'
                  }`}
                >
                  <input
                    type="radio"
                    name="target_kind"
                    value={t.value}
                    checked={target === t.value}
                    disabled={disabled}
                    onChange={() => setTarget(t.value)}
                    className="accent-vert"
                  />
                  <span className="text-[15px]">
                    {t.label}
                    {disabled ? <span className="block text-[13px] text-ardoise">Aucun collaborateur n’a de page à lui.</span> : null}
                  </span>
                </label>
              )
            })}
            {state.errors?.target_kind ? <p className="text-[13px] font-medium text-erreur">{state.errors.target_kind}</p> : null}
          </fieldset>
          {target === 'profile_page' ? (
            <SelectField label="Collaborateur" name="target_profile_id" defaultValue={defaults.target_profile_id ?? ''} error={state.errors?.target_profile_id}>
              <option value="">Choisir…</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectField>
          ) : (
            <input type="hidden" name="target_profile_id" value="" />
          )}
        </>
      )}
    </ContentForm>
  )
}

/** Saisie manuelle d'un code. */
export function CodeForm({ action }: { action: Action }) {
  return (
    <ContentForm action={action} submitLabel="Continuer">
      {(state) => (
        <Field
          label="Code du support"
          name="code"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="K7M-Q2X"
          required
          error={state.errors?.code}
          hint="Il figure sous le QR code ou au dos de la carte."
        />
      )}
    </ContentForm>
  )
}
