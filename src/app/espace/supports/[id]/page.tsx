import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { Alert, SecondaryButton, TextLink } from '@/components/ui'
import { requireOrgRole } from '@/lib/auth/guards'
import { createClient } from '@/lib/supabase/server'
import { formatSupportCode } from '@/lib/supports/code'
import { eventLabel, supportTypeLabel, type SupportTarget } from '@/lib/supports/labels'
import { isProvisionalDomain, supportUrl } from '@/lib/supports/qr'
import { setSupportActive, updateSupport } from '../actions'
import { SupportForm } from '../form'

type Params = Promise<{ id: string }>
type Search = Promise<{ message?: string; erreur?: string }>

const MESSAGES: Record<string, string> = {
  active: 'Support activé : il ouvre maintenant la destination choisie.',
  enregistre: 'Modifications enregistrées. Le prochain scan ouvre la nouvelle destination.',
  desactive: 'Support désactivé : un scan affiche « Ce support n’est plus actif ».',
  reactive: 'Support réactivé.',
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Ouagadougou' })

async function Detail({ params, searchParams }: { params: Params; searchParams: Search }) {
  const { id } = await params
  const { message, erreur } = await searchParams
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound()
  const membership = await requireOrgRole(['owner', 'admin'])
  const supabase = await createClient()

  const [{ data: support }, { data: events }, { data: profiles }] = await Promise.all([
    supabase
      .from('supports')
      .select('id, code, type, label, status, target_kind, target_profile_id, has_nfc, is_test')
      .eq('id', id)
      .eq('organization_id', membership.organizationId)
      .maybeSingle(),
    supabase.from('support_events').select('id, event, created_at').eq('support_id', id).order('created_at', { ascending: false }).limit(30),
    supabase
      .from('member_profiles')
      .select('id, first_name, last_name')
      .eq('organization_id', membership.organizationId)
      .eq('has_own_page', true)
      .eq('publication_status', 'published')
      .eq('status', 'active')
      .is('deleted_at', null)
      .order('position'),
  ])
  if (!support) notFound()

  const code = support.code as string
  const active = support.status === 'active'
  const provisional = isProvisionalDomain() || (support.is_test as boolean)

  return (
    <div className="flex flex-col gap-5">
      <TextLink href="/espace/supports" className="text-sm">
        Retour aux supports
      </TextLink>
      <div>
        <h1 className="font-titre text-2xl font-semibold">{(support.label as string | null) ?? supportTypeLabel(support.type as string)}</h1>
        <p className="mt-1 text-[15px] text-ardoise">
          {supportTypeLabel(support.type as string)} · code {formatSupportCode(code)}
          {active ? '' : ' · désactivé'}
        </p>
      </div>

      {message && MESSAGES[message] ? <Alert tone="success">{MESSAGES[message]}</Alert> : null}
      {erreur === 'quota' ? <Alert>Votre offre ne permet pas d’activer un support de plus.</Alert> : null}
      {erreur === 'echec' ? <Alert>La modification a échoué. Réessayez.</Alert> : null}

      <section aria-labelledby="qr-titre" className="flex flex-col gap-4 rounded-2xl border border-bordure bg-white p-5 sm:flex-row sm:items-start">
        {/* eslint-disable-next-line @next/next/no-img-element -- image générée par nos soins, servie sans optimisation */}
        <img src={`/espace/supports/${id}/qr.svg`} alt={`QR code du support ${formatSupportCode(code)}`} width={168} height={168} className="h-42 w-42 shrink-0 self-center rounded-xl border border-bordure" />
        <div className="flex min-w-0 flex-col gap-2.5">
          <h2 id="qr-titre" className="text-base font-semibold">
            QR code et puce NFC
          </h2>
          {provisional ? (
            <Alert tone="info">
              Adresse provisoire, pour les essais : n’imprimez pas ce QR code pour un client avant la mise en place du
              domaine définitif.
            </Alert>
          ) : null}
          <dl className="flex flex-col gap-1.5 text-sm">
            <div>
              <dt className="font-semibold">Adresse du QR code</dt>
              <dd className="break-all text-ardoise">{supportUrl(code)}</dd>
            </div>
            <div>
              <dt className="font-semibold">Adresse à programmer dans la puce NFC</dt>
              <dd className="break-all text-ardoise">{supportUrl(code, true)}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-2">
            <a href={`/espace/supports/${id}/qr.svg?telecharger=1`} className="inline-flex min-h-11 items-center rounded-xl border border-bordure px-4 text-sm font-semibold hover:bg-neige">
              Télécharger (SVG, pour l’imprimeur)
            </a>
            <a href={`/espace/supports/${id}/qr.png?telecharger=1`} className="inline-flex min-h-11 items-center rounded-xl border border-bordure px-4 text-sm font-semibold hover:bg-neige">
              Télécharger (PNG)
            </a>
          </div>
        </div>
      </section>

      <section aria-labelledby="reglages-titre" className="flex flex-col gap-3">
        <h2 id="reglages-titre" className="text-base font-semibold">
          Nom et destination
        </h2>
        {active ? (
          <SupportForm
            action={updateSupport}
            submitLabel="Enregistrer"
            hidden={{ id }}
            defaults={{
              label: (support.label as string | null) ?? '',
              target_kind: support.target_kind as SupportTarget,
              target_profile_id: support.target_profile_id as string | null,
            }}
            profiles={(profiles ?? []).map((p) => ({ id: p.id as string, name: `${p.first_name} ${p.last_name}`.trim() }))}
          />
        ) : (
          <p className="text-[15px] text-ardoise">Réactivez ce support pour modifier sa destination.</p>
        )}
      </section>

      <section aria-labelledby="etat-titre" className="flex flex-col gap-2 rounded-2xl border border-bordure bg-white p-5">
        <h2 id="etat-titre" className="text-base font-semibold">
          {active ? 'Désactiver ce support' : 'Réactiver ce support'}
        </h2>
        <p className="text-sm text-ardoise">
          {active
            ? 'Perdu, volé ou retiré : un scan affichera « Ce support n’est plus actif ». Vous pourrez le réactiver.'
            : 'Il ouvrira de nouveau sa destination. Il compte alors dans la limite de votre offre.'}
        </p>
        <form action={setSupportActive}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="active" value={active ? '0' : '1'} />
          <SecondaryButton type="submit" className="mt-1">
            {active ? 'Désactiver' : 'Réactiver'}
          </SecondaryButton>
        </form>
      </section>

      <section aria-labelledby="historique-titre" className="flex flex-col gap-2">
        <h2 id="historique-titre" className="text-base font-semibold">
          Historique
        </h2>
        <ol className="flex flex-col gap-1 rounded-2xl border border-bordure bg-white p-4 text-sm">
          {(events ?? []).map((e) => (
            <li key={e.id as number} className="flex justify-between gap-3">
              <span>{eventLabel(e.event as string)}</span>
              <span className="shrink-0 text-ardoise">{dateFormat.format(new Date(e.created_at as string))}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

export default function Page({ params, searchParams }: { params: Params; searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Detail params={params} searchParams={searchParams} />
    </Suspense>
  )
}
