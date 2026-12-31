import { BodyBlock, HeaderBlock, SideBlock, StickyBar, type FullData } from '@/components/public/blocks'
import { DemoNotice, PublicFooter } from '@/components/public/parts'
import { SIDE_BLOCKS, resolveLayout, type ResolvedLayout } from '@/lib/studio/layout'
import type { Theme } from '@/lib/studio/schema'
import { themeStyle } from '@/lib/studio/theme'

/** Mise en page publiée (ou par défaut), avec les droits de l'offre. */
export function publishedLayout(page: FullData): ResolvedLayout {
  return resolveLayout(page.layout, page.studio_blocks === 'all' ? 'all' : 'essentials', {
    themeLevel: page.theme_level ?? 'basic',
    removeBranding: page.remove_branding ?? false,
  })
}

/**
 * Fond et variables du thème de l'entreprise, sur toute la largeur de
 * l'écran. Utilisé par la page entreprise, les fiches et les réalisations.
 */
export function ThemeRoot({ theme, children }: { theme: Theme; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-neige text-encre" style={themeStyle(theme)}>
      {children}
    </div>
  )
}

/**
 * Page entreprise complète. Utilisée par la page publique (version publiée)
 * et par l'aperçu du Studio (brouillon) : le rendu est le même.
 */
export function FullPage({ page, layout }: { page: FullData; layout: ResolvedLayout }) {
  const header = layout.blocks.find((b) => b.type === 'header')
  const body = layout.blocks.filter((b) => b.type !== 'header')
  const side = body.filter((b) => SIDE_BLOCKS.includes(b.type))

  return (
    // Mobile : une colonne, dans l'ordre choisi (maquette « Page entreprise
    // mobile »). Ordinateur, à partir de 1024 px : couverture pleine largeur,
    // puis contenu et colonne de contact côte à côte.
    <ThemeRoot theme={layout.theme}>
      <div className="mx-auto max-w-3xl pb-28 lg:max-w-none lg:pb-0">
        {page.org.is_demo && <DemoNotice />}
        {header?.type === 'header' && <HeaderBlock block={header} page={page} />}

        <main className="lg:mx-auto lg:grid lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start lg:gap-4 lg:px-2 lg:pb-8">
          <div className="min-w-0">
            {body.map((block) => (
              <BodyBlock key={block.id} block={block} page={page} />
            ))}
          </div>
          <aside className="min-w-0">
            {side.map((block) => (
              <SideBlock key={block.id} block={block} page={page} />
            ))}
          </aside>
        </main>

        <PublicFooter branding={layout.theme.branding} reportSlug={page.org.slug} />
        <StickyBar page={page} withQuote={body.some((b) => b.type === 'quote')} />
      </div>
    </ThemeRoot>
  )
}
