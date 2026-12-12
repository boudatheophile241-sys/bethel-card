'use client'

import { startTransition, useActionState, type ReactNode } from 'react'
import { Icon } from '@/components/icons'
import { Alert, PrimaryButton } from '@/components/ui'

// Outils communs aux formulaires de contenu.

export type FormState = { errors?: Record<string, string>; message?: string; saved?: boolean }

type Action = (prev: FormState, formData: FormData) => Promise<FormState>

/**
 * Formulaire envoyé manuellement : avec action={…} seul, React vide le
 * formulaire après l'envoi et les champs saisis seraient perdus en cas d'erreur.
 * L'action reste déclarée sur le formulaire : avant l'hydratation, le
 * navigateur l'envoie alors en POST à l'action serveur, jamais en GET (les
 * champs, téléphones ou e-mails compris, ne doivent pas finir dans l'adresse).
 * Après l'hydratation, onSubmit annule l'envoi natif et React n'exécute pas
 * l'action une seconde fois.
 */
export function ContentForm({
  action,
  submitLabel,
  children,
}: {
  action: Action
  submitLabel: string
  children: (state: FormState) => ReactNode
}) {
  const [state, run, pending] = useActionState(action, {})
  return (
    <form
      action={run}
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        startTransition(() => run(data))
      }}
      className="flex flex-col gap-5"
      noValidate
    >
      {state.message ? <Alert>{state.message}</Alert> : null}
      {state.saved ? <Alert tone="success">Modifications enregistrées.</Alert> : null}
      {children(state)}
      <div className="sticky bottom-0 -mx-1 bg-neige/95 px-1 py-3 backdrop-blur">
        <PrimaryButton type="submit" disabled={pending}>
          {pending ? 'Enregistrement…' : submitLabel}
        </PrimaryButton>
      </div>
    </form>
  )
}

/** Choix d'image avec aperçu de l'image actuelle ou d'une icône d'attente. */
export function ImageInput({
  name,
  label,
  currentUrl,
  hint,
  error,
  round = false,
  multiple = false,
}: {
  name: string
  label: string
  currentUrl?: string | null
  hint?: string
  error?: string
  round?: boolean
  multiple?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-encre">{label}</span>
      <div className="flex items-center gap-4">
        {!multiple ? (
          <div
            className={`flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden bg-brume text-vert-profond ${
              round ? 'rounded-full' : 'rounded-xl'
            }`}
          >
            {currentUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- image déjà optimisée (WebP) servie par le stockage
              <img src={currentUrl} alt="" className="h-full w-full object-contain" />
            ) : (
              <Icon name={round ? 'user' : 'image'} className="h-8 w-8" />
            )}
          </div>
        ) : null}
        <label className="flex min-h-11 flex-1 cursor-pointer items-center rounded-xl border border-dashed border-bordure bg-white px-3.5 text-[15px] text-ardoise hover:border-vert">
          <input
            type="file"
            name={name}
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple={multiple}
            aria-label={label}
            aria-invalid={error ? true : undefined}
            className="w-full text-[14px] file:mr-3 file:min-h-9 file:rounded-lg file:border-0 file:bg-brume file:px-3 file:font-semibold file:text-vert-profond"
          />
        </label>
      </div>
      {hint ? <p className="text-[13px] text-ardoise">{hint}</p> : null}
      {error ? <p className="text-[13px] font-medium text-erreur">{error}</p> : null}
    </div>
  )
}
