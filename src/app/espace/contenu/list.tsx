import Link from 'next/link'
import type { ReactNode } from 'react'
import { Icon, type IconName } from '@/components/icons'
import { Alert, ButtonLink, StatusBadge } from '@/components/ui'
import type { ContentTable } from '@/lib/content/server'
import { deleteItem, moveItem, setPublication } from './actions'
import { ConfirmButton } from './confirm-button'

export type ListItem = {
  id: string
  title: string
  subtitle?: string | null
  status: 'draft' | 'published'
  thumbUrl?: string | null
  icon?: IconName
}

const MESSAGES: Record<string, string> = {
  enregistre: 'Modifications enregistrées.',
  publie: 'Élément publié : il est visible sur votre page.',
  depublie: 'Élément passé en brouillon : il n’est plus visible sur votre page.',
  supprime: 'Élément supprimé.',
}

const QUOTA_LABELS: Record<string, string> = {
  max_services: 'services publiés',
  max_products: 'produits publiés',
  max_projects: 'réalisations publiées',
  max_profiles: 'fiches publiées',
}

export function Flash({ message, erreur }: { message?: string; erreur?: string }) {
  if (erreur?.startsWith('quota-')) {
    const what = QUOTA_LABELS[erreur.slice(6)] ?? 'éléments'
    return (
      <Alert>
        Limite de votre offre atteinte ({what}). Dépubliez un autre élément ou passez à l’offre supérieure.
      </Alert>
    )
  }
  if (erreur) return <Alert>L’opération n’a pas abouti. Rechargez la page et réessayez.</Alert>
  if (message && MESSAGES[message]) return <Alert tone="success">{MESSAGES[message]}</Alert>
  return null
}

export function ListHeader({
  title,
  description,
  addHref,
  addLabel,
  usage,
}: {
  title: string
  description: string
  addHref: string
  addLabel: string
  usage?: { published: number; limit: number | null; label: string }
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-titre text-2xl font-semibold">{title}</h1>
        <p className="mt-1 text-[15px] text-ardoise">{description}</p>
        {usage ? (
          <p className="mt-1 text-[13px] font-medium text-ardoise">
            {usage.limit === 0
              ? 'Non inclus dans votre offre actuelle : vous pouvez préparer des brouillons.'
              : `${usage.label} : ${usage.published}${usage.limit === null ? '' : ` sur ${usage.limit} avec votre offre`}`}
          </p>
        ) : null}
      </div>
      <ButtonLink href={addHref} className="shrink-0 gap-2 whitespace-nowrap sm:w-auto">
        <Icon name="plus" />
        {addLabel}
      </ButtonLink>
    </div>
  )
}

function Hidden({ table, id }: { table: ContentTable; id: string }) {
  return (
    <>
      <input type="hidden" name="table" value={table} />
      <input type="hidden" name="id" value={id} />
    </>
  )
}

const iconButton =
  'inline-flex h-11 w-11 items-center justify-center rounded-xl text-ardoise hover:bg-neige hover:text-encre disabled:opacity-30'

export function ContentList({
  table,
  items,
  editBase,
  empty,
}: {
  table: ContentTable
  items: ListItem[]
  editBase: string
  empty: ReactNode
}) {
  if (items.length === 0) {
    return <div className="rounded-2xl border border-dashed border-bordure bg-white p-6 text-[15px] text-ardoise">{empty}</div>
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item, index) => (
        <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-bordure bg-white p-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brume text-vert-profond">
            {item.thumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- vignette déjà optimisée (WebP) servie par le stockage
              <img src={item.thumbUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
            ) : (
              <Icon name={item.icon ?? 'image'} className="h-6 w-6" />
            )}
          </div>
          <Link href={`${editBase}/${item.id}`} className="min-w-0 flex-1 py-1">
            <span className="line-clamp-2 break-words text-[15px] font-semibold text-encre">{item.title}</span>
            <span className="mt-0.5 flex flex-wrap items-center gap-2 text-[13px] text-ardoise">
              <StatusBadge status={item.status} />
              {item.subtitle ? <span className="break-words">{item.subtitle}</span> : null}
            </span>
          </Link>
          <div className="flex shrink-0 items-center">
            <form action={moveItem} className="hidden sm:block">
              <Hidden table={table} id={item.id} />
              <input type="hidden" name="direction" value="up" />
              <button type="submit" className={iconButton} disabled={index === 0} aria-label={`Monter « ${item.title} »`}>
                <Icon name="up" />
              </button>
            </form>
            <form action={moveItem} className="hidden sm:block">
              <Hidden table={table} id={item.id} />
              <input type="hidden" name="direction" value="down" />
              <button
                type="submit"
                className={iconButton}
                disabled={index === items.length - 1}
                aria-label={`Descendre « ${item.title} »`}
              >
                <Icon name="down" />
              </button>
            </form>
            <form action={setPublication}>
              <Hidden table={table} id={item.id} />
              <input type="hidden" name="status" value={item.status === 'published' ? 'draft' : 'published'} />
              <button type="submit" className="min-h-11 rounded-xl px-3 text-[13px] font-semibold text-vert-profond hover:bg-brume">
                {item.status === 'published' ? 'Dépublier' : 'Publier'}
              </button>
            </form>
            <form action={deleteItem}>
              <Hidden table={table} id={item.id} />
              <ConfirmButton
                className={iconButton}
                message={`Supprimer « ${item.title} » ? L’élément disparaîtra de votre espace et de votre page.`}
                aria-label={`Supprimer « ${item.title} »`}
              >
                <Icon name="trash" />
              </ConfirmButton>
            </form>
          </div>
        </li>
      ))}
    </ul>
  )
}
