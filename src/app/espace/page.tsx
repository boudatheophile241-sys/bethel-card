import type { Metadata } from 'next'
import { Suspense } from 'react'
import { signOut } from '@/app/(auth)/actions'
import { Alert, Logo } from '@/components/ui'
import { requireCurrentMembership, requireUser } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { ResendVerification } from './resend'

export const metadata: Metadata = { title: 'Mon espace', robots: { index: false } }

const ROLE_LABELS = { owner: 'Propriétaire', admin: 'Administrateur', editor: 'Éditeur', member: 'Membre' } as const

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Ouagadougou' })

async function Dashboard({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const user = await requireUser()
  const membership = await requireCurrentMembership()
  const { email } = await searchParams
  const supabase = await createClient()

  const [{ data: account }, { data: subscription }] = await Promise.all([
    supabase.from('user_accounts').select('first_name, email_verified_at').eq('id', user.id).maybeSingle(),
    supabase
      .from('subscriptions')
      .select('plan_code, status, trial_ends_at, current_period_end')
      .eq('organization_id', membership.organizationId)
      .in('status', ['trialing', 'active', 'past_due'])
      .maybeSingle(),
  ])

  const org = membership.organization
  const verified = Boolean(account?.email_verified_at)

  return (
    <div className="flex flex-col gap-5">
      {email === 'verifie' ? <Alert tone="success">Votre adresse e-mail est confirmée.</Alert> : null}
      {email === 'lien-invalide' ? (
        verified ? (
          <Alert tone="success">Votre adresse e-mail est déjà confirmée.</Alert>
        ) : (
          <Alert>Ce lien de confirmation est invalide ou expiré. Demandez-en un nouveau ci-dessous.</Alert>
        )
      ) : null}

      <section className="rounded-2xl border border-bordure bg-white p-5 sm:p-6">
        <p className="text-sm text-ardoise">Bonjour{account?.first_name ? ` ${account.first_name}` : ''},</p>
        <h1 className="mt-1 font-titre text-2xl font-semibold">{org.name}</h1>
        <dl className="mt-4 grid gap-3 text-[15px] sm:grid-cols-2">
          <div>
            <dt className="text-[13px] text-ardoise">Adresse réservée</dt>
            <dd className="font-medium">bethelcard.com/{org.slug}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-ardoise">Votre rôle</dt>
            <dd className="font-medium">{ROLE_LABELS[membership.role]}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-ardoise">Offre</dt>
            <dd className="font-medium">
              {subscription
                ? subscription.status === 'trialing' && subscription.trial_ends_at
                  ? `Essai Business jusqu'au ${dateFormat.format(new Date(subscription.trial_ends_at))}`
                  : `${subscription.plan_code} jusqu'au ${dateFormat.format(new Date(subscription.current_period_end))}`
                : 'Version minimale'}
            </dd>
          </div>
        </dl>
        <p className="mt-4 rounded-xl bg-neige px-4 py-3 text-[13px] text-ardoise">
          En construction : la page publique de votre entreprise arrive à l&apos;étape suivante du projet. Votre
          adresse est déjà réservée.
        </p>
      </section>

      {!verified ? (
        <section className="rounded-2xl border border-bordure bg-white p-5 sm:p-6">
          <h2 className="font-titre text-lg font-semibold">Confirmez votre adresse e-mail</h2>
          <p className="mt-1 text-[15px] text-ardoise">
            Nous avons envoyé un lien à {user.email}. La confirmation sécurise votre compte et vous permet de recevoir
            les demandes de vos clients.
          </p>
          <ResendVerification />
        </section>
      ) : null}
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-bordure bg-white">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
          <Logo />
          <form action={signOut}>
            <button type="submit" className="min-h-11 px-2 text-sm font-semibold text-ardoise hover:text-encre">
              Se déconnecter
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
          <Dashboard searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  )
}
