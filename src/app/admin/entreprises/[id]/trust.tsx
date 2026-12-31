import { LEVEL_LABELS, VERIFICATION_LABELS, targetLabel } from '@/lib/moderation/labels'
import { ModerateForm, RevertForm, WithdrawForm, type Target } from '../../moderation/forms'

// Fiche entreprise : mesures de modération et badge (étape 6b).

export type Trust = {
  status: string
  verification_status: string
  open_signals: number
  targets: Target[]
  actions: { id: string; level: string; target_label: string | null; reason: string; created_at: string; actor: string | null; reverted_at: string | null; revert_reason: string | null }[]
}

export function TrustSection({ org, trust, role, report, flag, fmt }: { org: { id: string; name: string }; trust: Trust; role: string | undefined; report?: string; flag?: string; fmt: (iso: string) => string }) {
  const canModerate = role === 'super_admin' || role === 'moderator'
  return (
    <section id="moderation" aria-labelledby="moderation-titre" className="flex scroll-mt-4 flex-col gap-4 rounded-2xl border border-bordure bg-white p-5">
      <div>
        <h2 id="moderation-titre" className="font-titre text-lg font-semibold">
          Confiance et modération
        </h2>
        <p className="mt-1 text-[15px] text-ardoise">
          {VERIFICATION_LABELS[trust.verification_status]} · {trust.open_signals} signalement(s) ou alerte(s) à traiter
        </p>
      </div>
      {canModerate && trust.verification_status === 'verified' ? <WithdrawForm org={org.id} /> : null}
      {report || flag ? <p className="rounded-xl bg-brume px-4 py-3 text-sm font-medium text-vert-profond">La mesure sera reliée au {report ? 'signalement' : 'signal automatique'} que vous avez ouvert.</p> : null}
      {canModerate ? (
        <ModerateForm key={trust.actions.length} org={org.id} orgName={org.name} targets={trust.targets} canDelete={role === 'super_admin'} report={report} flag={flag} />
      ) : (
        <p className="text-[15px] text-ardoise">Réservé aux rôles « modérateur » et « super-administrateur ».</p>
      )}
      <ul className="flex flex-col gap-2 text-sm">
        {trust.actions.map((a) => (
          <li key={a.id} className={`border-t border-bordure pt-3 ${a.reverted_at ? 'opacity-70' : ''}`}>
            <p className="font-semibold">
              {LEVEL_LABELS[a.level]}
              {a.target_label ? ` · ${targetLabel(a.target_label)}` : ''}
            </p>
            <p className="break-words text-ardoise">
              « {a.reason} » · {a.actor ?? 'agent inconnu'}, le {fmt(a.created_at)}
            </p>
            {a.reverted_at ? (
              <p className="font-semibold text-vert-profond">
                Annulée le {fmt(a.reverted_at)} : « {a.revert_reason} »
              </p>
            ) : canModerate && (a.level !== 'delete' || role === 'super_admin') ? (
              <RevertForm action={a.id} />
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
