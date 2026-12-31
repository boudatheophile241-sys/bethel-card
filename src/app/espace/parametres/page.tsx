import type { Metadata } from 'next'
import { Suspense } from 'react'
import { Alert, Card } from '@/components/ui'
import { requireCurrentMembership } from '@/lib/auth/guards'
import { formatDay } from '@/lib/content/dates'
import { createClient } from '@/lib/supabase/server'
import { CancelDeletionForm, DeletionForm, RetentionForm } from './forms'

// Paramètres (ADR 0023) : conservation des demandes, téléchargement des
// données, suppression du compte.

export const metadata: Metadata = { title: 'Paramètres', robots: { index: false } }

const download = 'flex min-h-12 items-center justify-center rounded-xl border-[1.5px] border-encre px-4 font-semibold'

async function Content() {
  const membership = await requireCurrentMembership()
  if (membership.role !== 'owner' && membership.role !== 'admin') {
    return <p className="text-[15px] text-ardoise">Seul un propriétaire ou un administrateur de votre entreprise peut ouvrir cette page.</p>
  }
  const supabase = await createClient()
  const [org, deletion] = await Promise.all([
    supabase.from('organizations').select('lead_retention_months').eq('id', membership.organizationId).single(),
    supabase
      .from('account_deletions')
      .select('execute_after')
      .eq('organization_id', membership.organizationId)
      .is('canceled_at', null)
      .is('completed_at', null)
      .maybeSingle(),
  ])
  if (org.error || deletion.error) return <p className="text-[15px] text-ardoise">Ces informations sont momentanément indisponibles.</p>
  const months = org.data.lead_retention_months as number
  const pending = deletion.data?.execute_after as string | undefined
  const owner = membership.role === 'owner'

  return (
    <>
      {pending ? (
        <Card className="flex flex-col gap-4">
          <Alert>Votre compte sera supprimé le {formatDay(pending)}. D’ici là, votre page reste en ligne et vous pouvez annuler.</Alert>
          {owner ? <CancelDeletionForm /> : null}
        </Card>
      ) : null}

      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="font-titre text-lg font-semibold">Conservation des demandes</h2>
          <p className="mt-1 text-[15px] text-ardoise">Après cette durée, le nom, les coordonnées et le message du client sont effacés automatiquement. La demande reste comptée dans vos statistiques.</p>
        </div>
        <RetentionForm key={months} months={months} />
      </Card>

      <Card className="flex flex-col gap-4">
        <div>
          <h2 className="font-titre text-lg font-semibold">Télécharger vos données</h2>
          <p className="mt-1 text-[15px] text-ardoise">Vos demandes s’ouvrent dans Excel. L’export complet est un fichier technique, utile à un informaticien ou pour changer de service.</p>
        </div>
        <a href="/espace/demandes/export" download className={download}>
          Demandes (Excel)
        </a>
        {owner ? (
          <a href="/espace/parametres/export" download className={download}>
            Toutes mes données
          </a>
        ) : null}
      </Card>

      {owner && !pending ? (
        <Card className="flex flex-col gap-4">
          <div>
            <h2 className="font-titre text-lg font-semibold">Supprimer le compte</h2>
            <p className="mt-1 text-[15px] text-ardoise">
              Votre page, vos photos, votre équipe, vos demandes et vos statistiques seront effacées après 14 jours. Vos QR codes imprimés ne mèneront plus à votre page. Vous pouvez annuler pendant ces 14
              jours ; ensuite, rien ne pourra être récupéré.
            </p>
          </div>
          <DeletionForm orgName={membership.organization.name} />
        </Card>
      ) : null}
    </>
  )
}

export default function Page() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-titre text-2xl font-semibold">Paramètres</h1>
      <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
        <Content />
      </Suspense>
    </div>
  )
}
