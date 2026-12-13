import { Suspense } from 'react'
import { Alert } from '@/components/ui'
import { requireCurrentMembership } from '@/lib/auth/guards'
import { draftMedia, loadStudio } from '@/lib/studio/server'
import { Studio } from './studio'

async function Content() {
  const membership = await requireCurrentMembership()
  if (membership.role !== 'owner' && membership.role !== 'admin') {
    return <Alert tone="info">Seuls le propriétaire et les administrateurs de l’entreprise modifient la page.</Alert>
  }
  const state = await loadStudio(membership)
  const media = await draftMedia(membership.organizationId, state.doc.blocks)
  return <Studio initial={state} media={media} slug={membership.organization.slug} />
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement du Studio…</p>}>
      <Content />
    </Suspense>
  )
}
