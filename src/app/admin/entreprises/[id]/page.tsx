import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { z } from 'zod'
import { requireStaff } from '@/lib/auth/guards'
import { formatXof } from '@/lib/content/format'
import { formatPhone } from '@/lib/public/links'
import { createClient } from '@/lib/supabase/server'
import { KIND_LABELS, METHOD_LABELS, PAID_PLANS, PERIOD_LABELS, PLAN_NAMES, SUBSCRIPTION_STATUS_LABELS } from '@/lib/subscriptions/labels'
import { GrantForm, RevokeForm } from './forms'
import { TrustSection, type Trust } from './trust'

// Console : fiche d'une entreprise (étape 6a). Aucun contenu de demande :
// seulement leur nombre (ADR 0007).

type Detail = {
  org: { id: string; name: string; slug: string; status: string; sector: string | null; city: string | null; whatsapp: string | null; phone: string | null; email: string | null; created_at: string }
  managers: { role: string; email: string }[]
  plan: string
  access_until: string | null
  subscriptions: { id: string; plan_code: string; billing_period: string; status: string; starts_at: string; ends_at: string }[]
  grants: {
    id: string
    kind: string
    plan_code: string
    billing_period: string
    period_count: number
    starts_at: string
    ends_at: string
    indicative_amount: number
    amount_collected: number | null
    method: string
    reference: string | null
    note: string
    created_at: string
    granted_by: string | null
    revoked_at: string | null
    revoke_reason: string | null
  }[]
  counts: { profiles: number; supports: number; leads: number }
}

const dateFormat = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Ouagadougou' })
const fmt = (iso: string) => dateFormat.format(new Date(iso))

type Search = Promise<{ signalement?: string | string[]; alerte?: string | string[] }>
const uuid = (v: unknown) => z.uuid().safeParse(v).data

async function Fiche({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  const user = await requireStaff()
  const id = z.uuid().safeParse((await params).id)
  if (!id.success) notFound()
  const supabase = await createClient()
  const origin = await searchParams
  const [{ data, error }, { data: trust }, { data: staff }] = await Promise.all([
    supabase.rpc('admin_organization', { p_org: id.data }),
    supabase.rpc('admin_organization_trust', { p_org: id.data }),
    supabase.from('staff_members').select('role').eq('user_id', user.id).maybeSingle(),
  ])
  if (error || !data) notFound()
  const d = data as Detail
  const canGrant = staff?.role === 'super_admin' || staff?.role === 'operations'
  const latestActive = d.grants.find((g) => !g.revoked_at)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/admin/entreprises" className="text-sm font-semibold text-vert-profond underline-offset-4 hover:underline">
          Entreprises
        </Link>
        <h1 className="mt-1 font-titre text-2xl font-semibold">{d.org.name}</h1>
        <p className="mt-1 text-[15px] text-ardoise">
          <a href={`/${d.org.slug}`} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
            /{d.org.slug}
          </a>
          {user.role === 'super_admin' ? (
            <>
              {' · '}
              <Link href={`/admin/journal?entreprise=${d.org.id}`} className="font-semibold text-vert-profond underline-offset-4 hover:underline">
                Journal
              </Link>
            </>
          ) : null}
          {d.org.city ? ` · ${d.org.city}` : ''}
          {d.org.sector ? ` · ${d.org.sector}` : ''}
          {d.org.status === 'suspended' ? ' · suspendue' : d.org.status === 'deleted' ? ' · supprimée' : ''}
        </p>
      </div>

      <section className="grid gap-3 rounded-2xl border border-bordure bg-white p-5 text-[15px] sm:grid-cols-2">
        <div>
          <p className="text-[13px] text-ardoise">Offre en cours</p>
          <p className="font-semibold">{PLAN_NAMES[d.plan] ?? d.plan}</p>
        </div>
        <div>
          <p className="text-[13px] text-ardoise">Accès jusqu’au (grâce comprise)</p>
          <p className="font-semibold">{d.access_until ? fmt(d.access_until) : '—'}</p>
        </div>
        <div>
          <p className="text-[13px] text-ardoise">Contacts</p>
          <p>
            {d.org.whatsapp ? `WhatsApp ${formatPhone(d.org.whatsapp)}` : 'Pas de WhatsApp'}
            {d.org.phone ? ` · ${formatPhone(d.org.phone)}` : ''}
          </p>
          {d.managers.map((m) => (
            <p key={m.email} className="break-all text-ardoise">
              {m.email} ({m.role === 'owner' ? 'propriétaire' : 'administrateur'})
            </p>
          ))}
        </div>
        <div>
          <p className="text-[13px] text-ardoise">Contenu</p>
          <p>
            {d.counts.profiles} fiche(s) · {d.counts.supports} support(s) actif(s) · {d.counts.leads} demande(s)
          </p>
          <p className="text-[13px] text-ardoise">Inscrite le {fmt(d.org.created_at)}</p>
        </div>
      </section>

      <section aria-labelledby="activer" className="flex flex-col gap-3 rounded-2xl border border-bordure bg-white p-5">
        <h2 id="activer" className="font-titre text-lg font-semibold">
          Activer ou prolonger une offre
        </h2>
        {canGrant ? (
          <GrantForm key={d.grants.filter((g) => g.revoked_at).length} org={d.org.id} orgName={d.org.name} plans={PAID_PLANS.map((code) => ({ code, name: PLAN_NAMES[code] }))} />
        ) : (
          <p className="text-[15px] text-ardoise">Réservé aux rôles « opérations » et « super-administrateur ».</p>
        )}
      </section>

      <section aria-labelledby="activations" className="flex flex-col gap-2">
        <h2 id="activations" className="font-titre text-lg font-semibold">
          Activations
        </h2>
        {d.grants.length === 0 ? <p className="text-[15px] text-ardoise">Aucune activation pour l’instant.</p> : null}
        <ul className="flex flex-col gap-2">
          {d.grants.map((g) => (
            <li key={g.id} className={`rounded-2xl border border-bordure bg-white px-4 py-3 text-sm ${g.revoked_at ? 'opacity-70' : ''}`}>
              <p className="font-semibold">
                {KIND_LABELS[g.kind]} · {PLAN_NAMES[g.plan_code]} {PERIOD_LABELS[g.billing_period].toLowerCase()} × {g.period_count} · du {fmt(g.starts_at)} au {fmt(g.ends_at)}
              </p>
              <p className="text-ardoise">
                {METHOD_LABELS[g.method]}
                {g.amount_collected !== null ? ` · ${formatXof(g.amount_collected)} noté` : ''} · indicatif {formatXof(g.indicative_amount)}
                {g.reference ? ` · réf. ${g.reference}` : ''}
              </p>
              <p className="text-ardoise">
                « {g.note} » · {g.granted_by ?? 'agent inconnu'}, le {fmt(g.created_at)}
              </p>
              {g.revoked_at ? (
                <p className="font-semibold text-erreur">
                  Annulée le {fmt(g.revoked_at)} : « {g.revoke_reason} »
                </p>
              ) : canGrant && latestActive?.id === g.id ? (
                <RevokeForm org={d.org.id} grant={g.id} />
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      {trust ? <TrustSection org={d.org} trust={trust as Trust} role={staff?.role as string | undefined} report={uuid(origin.signalement)} flag={uuid(origin.alerte)} fmt={fmt} /> : null}

      <section aria-labelledby="historique" className="flex flex-col gap-2">
        <h2 id="historique" className="font-titre text-lg font-semibold">
          Historique des abonnements
        </h2>
        <ul className="flex flex-col gap-1 text-sm">
          {d.subscriptions.map((s) => (
            <li key={s.id} className="flex flex-wrap gap-x-2 border-t border-bordure py-2">
              <span className="font-semibold">
                {PLAN_NAMES[s.plan_code]} · {PERIOD_LABELS[s.billing_period]}
              </span>
              <span className="text-ardoise">
                du {fmt(s.starts_at)} au {fmt(s.ends_at)} · {SUBSCRIPTION_STATUS_LABELS[s.status]}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Fiche params={params} searchParams={searchParams} />
    </Suspense>
  )
}
