import { redirect } from 'next/navigation'
import { Suspense } from 'react'
import { requireUser } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { EnrollTotp, VerifyTotpForm } from '../forms'

// Le personnel Bethel Digital confirme son identité par un second facteur
// (application d'authentification) avant tout accès à l'administration (ADR 0008).

async function Content() {
  const user = await requireUser()
  if (user.aal === 'aal2') redirect('/admin/supports')

  const supabase = await createClient()
  const { data } = await supabase.auth.mfa.listFactors()
  const verified = data?.totp?.[0]

  return verified ? (
    <>
      <p className="text-[15px] text-ardoise">Saisissez le code affiché par votre application d’authentification.</p>
      <VerifyTotpForm factorId={verified.id} />
    </>
  ) : (
    <EnrollTotp />
  )
}

export default function Page() {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 rounded-2xl border border-bordure bg-white p-6">
      <h1 className="font-titre text-2xl font-semibold">Double authentification</h1>
      <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
        <Content />
      </Suspense>
    </div>
  )
}
