'use client'

import type { ComponentProps } from 'react'

/** Bouton d'envoi qui demande une confirmation avant une action destructive. */
export function ConfirmButton({ message, ...props }: ComponentProps<'button'> & { message: string }) {
  return (
    <button
      type="submit"
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault()
      }}
      {...props}
    />
  )
}
