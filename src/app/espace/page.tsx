import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { Alert } from '@/components/ui'
import { requireCurrentMembership, requireUser } from '@/lib/auth/guards'
import { formatTime } from '@/lib/content/dates'
import { siteUrl } from '@/lib/public/page-data'
import { createClient } from '@/lib/supabase/server'
import { PLAN_NAMES } from '@/lib/subscriptions/labels'
import { ResendVerification } from './resend'

export const metadata: Metadata = { title: 'Mon espace', robots: { index: false } }

const ROLE_LABELS = { owner: 'Propriétaire', admin: 'Administrateur', editor: 'Éditeur', member: 'Membre' } as const

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Ouagadougou' })

async function Dashboard({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const user = await requireUser()
  const membership = await requireCurrentMembership()
  const { email } = await searchParams
  const supabase = await createClient()

  const [{ data: account }, { data: trust }, { data: subscription }, { data: access }] = await Promise.all([
    supabase.from('user_accounts').select('first_name, email_verified_at').eq('id', user.id).maybeSingle(),
    supabase.rpc('get_my_trust', { p_org: membership.organizationId }),
    supabase
      .from('subscriptions')
      .select('plan_code, status, trial_ends_at, current_period_end')
      .eq('organization_id', membership.organizationId)
      .in('status', ['trialing', 'active', 'past_due'])
      .maybeSingle(),
    // Refusé (donc vide) pour un éditeur ou un simple membre.
    supabase.rpc('get_my_support_access', { p_org: membership.organizationId }),
  ])

  const org = membership.organization
  const openAccess = (access as { open?: { expires_at: string } | null } | null)?.open
  const verified = Boolean(account?.email_verified_at)
  const measures = ((trust as { actions?: { reverted_at: string | null }[] } | null)?.actions ?? []).filter((a) => !a.reverted_at)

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

      {measures.length > 0 ? (
        <Alert>
          Bethel Digital a pris une décision concernant votre page.{' '}
          <Link href="/espace/verification" className="underline underline-offset-4">
            Lire le motif
          </Link>
        </Alert>
      ) : null}

      {openAccess ? (
        <Alert tone="info">
          Bethel Digital peut lire vos demandes jusqu’à {formatTime(openAccess.expires_at)}.{' '}
          <Link href="/espace/assistance" className="underline underline-offset-4">
            Voir ou fermer l’accès
          </Link>
        </Alert>
      ) : null}

      <section className="rounded-2xl border border-bordure bg-white p-5 sm:p-6">
        <p className="text-sm text-ardoise">Bonjour{account?.first_name ? ` ${account.first_name}` : ''},</p>
        <h1 className="mt-1 font-titre text-2xl font-semibold">{org.name}</h1>
        <dl className="mt-4 grid gap-3 text-[15px] sm:grid-cols-2">
          <div>
            <dt className="text-[13px] text-ardoise">Adresse de votre page</dt>
            <dd className="break-all font-medium">{siteUrl(`/${org.slug}`).replace(/^https?:\/\//, '')}</dd>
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
                  : `${PLAN_NAMES[subscription.plan_code] ?? subscription.plan_code} jusqu'au ${dateFormat.format(new Date(subscription.current_period_end))}`
                : 'Version minimale'}{' '}
              <Link href="/espace/abonnement" className="text-sm font-semibold text-vert-profond underline-offset-4 hover:underline">
                Détails
              </Link>
            </dd>
          </div>
        </dl>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
          <a
            href={`/${org.slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-vert px-5 text-[15px] font-semibold text-white hover:bg-vert-profond"
          >
            Voir ma page publique
          </a>
          <p className="text-[13px] text-ardoise">
            C&apos;est la page que voient vos clients. Ici, dans votre espace, vous la modifiez.
          </p>
        </div>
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
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  )
}
