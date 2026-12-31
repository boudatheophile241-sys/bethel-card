'use client'

import { useActionState, useState } from 'react'
import { Alert, Field, PrimaryButton, SecondaryButton, SelectField } from '@/components/ui'
import { STAFF_ROLES } from '@/lib/console/labels'
import { addStaff, updateStaff, type TeamState } from './actions'

const options = STAFF_ROLES.map(([v, label, hint]) => (
  <option key={v} value={v}>
    {label} : {hint}
  </option>
))

export function AddStaffForm() {
  const [state, action, pending] = useActionState<TeamState, FormData>(addStaff, {})
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('')
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.message ? <Alert>{state.message}</Alert> : null}
      {state.done ? <Alert tone="success">{state.done}</Alert> : null}
      <Field label="Adresse e-mail de son compte" name="email" type="email" maxLength={254} autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} error={state.errors?.email} />
      <SelectField label="Rôle" name="role" value={role} onChange={(e) => setRole(e.target.value)} error={state.errors?.role}>
        <option value="">Choisir…</option>
        {options}
      </SelectField>
      <PrimaryButton type="submit" disabled={pending}>
        {pending ? 'Ajout…' : 'Donner l’accès à la console'}
      </PrimaryButton>
    </form>
  )
}

export function UpdateStaffForm({ user, role: initialRole, active: initialActive }: { user: string; role: string; active: boolean }) {
  const [state, action, pending] = useActionState<TeamState, FormData>(updateStaff, {})
  const [role, setRole] = useState(initialRole)
  const [active, setActive] = useState(initialActive ? 'oui' : 'non')
  return (
    <details>
      <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-vert-profond">Modifier l’accès</summary>
      <form action={action} className="mt-2 flex flex-col gap-3" noValidate>
        <input type="hidden" name="user" value={user} />
        {state.message ? <Alert>{state.message}</Alert> : null}
        {state.done ? <Alert tone="success">{state.done}</Alert> : null}
        <SelectField label="Rôle" name="role" value={role} onChange={(e) => setRole(e.target.value)} error={state.errors?.role}>
          {options}
        </SelectField>
        <SelectField label="Accès à la console" name="active" value={active} onChange={(e) => setActive(e.target.value)} error={state.errors?.active}>
          <option value="oui">Autorisé</option>
          <option value="non">Retiré</option>
        </SelectField>
        <SecondaryButton type="submit" disabled={pending}>
          {pending ? 'Enregistrement…' : 'Enregistrer'}
        </SecondaryButton>
      </form>
    </details>
  )
}
