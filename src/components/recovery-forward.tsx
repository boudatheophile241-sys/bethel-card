'use client'

import { useEffect } from 'react'
import { isRecoveryHash } from '@/lib/auth/recovery'

/**
 * Si Supabase renvoie le lien « mot de passe oublié » vers une autre page
 * (adresse par défaut du projet), on le fait suivre vers la page du nouveau
 * mot de passe, avec sa partie « # ».
 */
export function RecoveryForward() {
  useEffect(() => {
    if (isRecoveryHash(window.location.hash)) window.location.replace(`/reinitialiser-mot-de-passe${window.location.hash}`)
  }, [])
  return null
}
