import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { activateSupport } from '@/app/espace/supports/actions'
import { SupportForm } from '@/app/espace/supports/form'
import { ButtonLink, Logo } from '@/components/ui'
import { getCurrentUser, listMemberships, requireCurrentMembership } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { formatSupportCode, normalizeSupportCode } from '@/lib/supports/code'
import { resolveSupport } from '@/lib/supports/resolve'

// Arrivée d'un code non attribué (étape 3b, ADR 0006) : l'utilisateur prouve
// qu'il a le support en main en le scannant, puis le rattache à son entreprise.

export const metadata: Metadata = { title: 'Activer un support', robots: { index: false, follow: false } }

type Params = Promise<{ code: string }>

export function generateStaticParams() {
  return [{ code: '__modele' }]
}

export default function ActivateSupport({ params }: { params: Params }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-4 py-8">
      <Link href="/" aria-label="Bethel Card, accueil" className="self-center">
        <Logo />
      </Link>
      <Suspense fallback={<p className="text-center text-sm text-ardoise">Chargement…</p>}>
        <Content params={params} />
      </Suspense>
    </main>
  )
}

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-bordure bg-white p-5">
      <h1 className="font-titre text-2xl font-semibold">{title}</h1>
      {children}
    </div>
  )
}

async function Content({ params }: { params: Params }) {
  const code = normalizeSupportCode((await params).code)
  const support = code ? await resolveSupport(code) : { status: 'unknown' as const }

  if (!code || support.status === 'unknown') {
    return (
      <Box title="Ce code n’existe pas">
        <p className="text-ardoise">Vérifiez le code, ou scannez à nouveau le QR code du support.</p>
      </Box>
    )
  }
  if (support.status !== 'unassigned') {
    return (
      <Box title="Ce support est déjà activé">
        <p className="text-ardoise">Il est rattaché à une entreprise. Pour le modifier, rendez-vous dans l’espace de cette entreprise.</p>
        <ButtonLink href="/espace/supports">Mes supports</ButtonLink>
      </Box>
    )
  }

  const label = <p className="self-start rounded-xl bg-brume px-3 py-1.5 font-mono text-sm font-semibold text-vert-profond">Code {formatSupportCode(code)}</p>
  const user = await getCurrentUser()
  if (!user) {
    const next = encodeURIComponent(`/activer/${code}`)
    return (
      <Box title="Activer ce support">
        {label}
        <p className="text-ardoise">
          Ce support n’est rattaché à aucune entreprise. Connectez-vous à votre espace pour l’associer à votre page :
          vous choisirez ce qu’il ouvre quand on le scanne.
        </p>
        <ButtonLink href={`/connexion?suite=${next}&raison=activer-support`}>Se connecter pour l’activer</ButtonLink>
        <p className="text-center text-sm text-ardoise">
          Pas encore de compte ?{' '}
          <Link href="/inscription" className="font-semibold text-vert-profond">
            Créer la page de mon entreprise
          </Link>
          , puis scannez de nouveau ce support.
        </p>
      </Box>
    )
  }

  const memberships = await listMemberships()
  if (memberships.length === 0) {
    return (
      <Box title="Créez d’abord votre entreprise">
        {label}
        <p className="text-ardoise">Votre compte n’a pas encore d’entreprise. Créez-la, puis scannez de nouveau ce support.</p>
        <ButtonLink href="/bienvenue">Créer mon entreprise</ButtonLink>
      </Box>
    )
  }
  const membership = await requireCurrentMembership()
  if (membership.role !== 'owner' && membership.role !== 'admin') {
    return (
      <Box title="Activer ce support">
        {label}
        <p className="text-ardoise">
          Seul le propriétaire ou un administrateur de {membership.organization.name} peut activer un support. Transmettez-lui ce code.
        </p>
      </Box>
    )
  }

  const supabase = await createClient()
  const { data: profiles } = await supabase
    .from('member_profiles')
    .select('id, first_name, last_name')
    .eq('organization_id', membership.organizationId)
    .eq('has_own_page', true)
    .eq('publication_status', 'published')
    .eq('status', 'active')
    .is('deleted_at', null)
    .order('position')

  return (
    <Box title="Activer ce support">
      {label}
      <p className="text-ardoise">
        Il sera rattaché à <strong className="text-encre">{membership.organization.name}</strong>. Vous pourrez changer
        sa destination à tout moment, sans le réimprimer.
      </p>
      <SupportForm
        action={activateSupport}
        submitLabel="Activer ce support"
        hidden={{ code }}
        defaults={{ label: '', target_kind: 'organization_page', target_profile_id: null }}
        profiles={(profiles ?? []).map((p) => ({ id: p.id as string, name: `${p.first_name} ${p.last_name}`.trim() }))}
      />
    </Box>
  )
}
