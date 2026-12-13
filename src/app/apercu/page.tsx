import type { Metadata } from 'next'
import { Suspense } from 'react'
import { FullPage } from '@/components/public/full-page'
import { requireOrgRole } from '@/lib/auth/guards'
import { getPublicPage } from '@/lib/public/page-data'
import { resolveLayout } from '@/lib/studio/layout'
import { ESSENTIAL_BLOCKS, SCHEMA_VERSION } from '@/lib/studio/schema'
import { draftMedia, loadStudio } from '@/lib/studio/server'

// Aperçu du brouillon du Studio, affiché dans un cadre de l'écran Studio.
// Même rendu que la page publique ; contenu publié (services, réalisations…)
// et mise en page du brouillon. Réservé au propriétaire et aux administrateurs.

export const metadata: Metadata = { title: 'Aperçu', robots: { index: false, follow: false } }

async function Preview() {
  const membership = await requireOrgRole(['owner', 'admin'])
  const [state, page] = await Promise.all([loadStudio(membership), getPublicPage(membership.organization.slug)])
  if (!page || page.state !== 'full') {
    return (
      <p className="mx-auto max-w-md p-6 text-center text-ardoise">
        Votre page est en version minimale (offre expirée ou suspendue) : l’aperçu complet sera disponible au renouvellement.
      </p>
    )
  }
  const layout = resolveLayout(
    { version: 0, schema_version: SCHEMA_VERSION, theme: state.doc.theme, blocks: state.doc.blocks },
    state.rights.blocks === 'all' ? 'all' : 'essentials',
    state.rights,
  )
  // Les blocs hors offre restent dans le document mais ne s'affichent pas.
  const blocks = state.rights.blocks === 'all' ? layout.blocks : layout.blocks.filter((b) => ESSENTIAL_BLOCKS.includes(b.type))
  const media = await draftMedia(membership.organizationId, blocks)
  return <FullPage page={{ ...page, layout_media: media }} layout={{ ...layout, blocks }} />
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-6 text-center text-sm text-ardoise">Chargement de l’aperçu…</p>}>
      <Preview />
    </Suspense>
  )
}
