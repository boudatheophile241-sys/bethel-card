import { Suspense } from 'react'
import { Icon } from '@/components/icons'
import { ContentList, Flash, ListHeader } from '@/app/espace/contenu/list'
import { ConfirmButton } from '@/app/espace/contenu/confirm-button'
import { Alert, Card, SecondaryButton } from '@/components/ui'
import { getEntitlements, mediaUrls, requireEditor } from '@/lib/content/server'
import { addDepartment, deleteDepartment } from './actions'

type Search = Promise<{ message?: string; erreur?: string }>

const DEPARTMENT_MESSAGES: Record<string, { tone: 'success' | 'error'; text: string }> = {
  departement: { tone: 'success', text: 'Département ajouté.' },
  'departement-supprime': { tone: 'success', text: 'Département supprimé. Ses fiches sont conservées, sans département.' },
  'departement-existe': { tone: 'error', text: 'Ce département existe déjà.' },
}

async function Team({ searchParams }: { searchParams: Search }) {
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId
  const { message, erreur } = await searchParams
  const [{ data: departments }, { data: profiles }, entitlements] = await Promise.all([
    supabase.from('departments').select('id, name').eq('organization_id', orgId).order('position').order('created_at'),
    supabase
      .from('member_profiles')
      .select('id, first_name, last_name, job_title, department_id, photo_media_id, publication_status')
      .eq('organization_id', orgId)
      .is('deleted_at', null)
      .order('position')
      .order('created_at'),
    getEntitlements(supabase, orgId),
  ])
  const rows = profiles ?? []
  const depts = new Map((departments ?? []).map((d) => [d.id as string, d.name as string]))
  const urls = await mediaUrls(supabase, rows.map((r) => r.photo_media_id as string | null))
  const deptNotice = DEPARTMENT_MESSAGES[message ?? erreur ?? '']

  return (
    <div className="flex flex-col gap-5">
      <ListHeader
        title="Équipe"
        description="Les personnes que vos clients peuvent contacter, classées par département."
        addHref="/espace/equipe/nouveau"
        addLabel="Ajouter une fiche"
        usage={{
          published: rows.filter((r) => r.publication_status === 'published').length,
          limit: entitlements.limit('max_profiles'),
          label: 'Fiches publiées',
        }}
      />
      {deptNotice ? <Alert tone={deptNotice.tone}>{deptNotice.text}</Alert> : <Flash message={message} erreur={erreur} />}
      <ContentList
        table="member_profiles"
        editBase="/espace/equipe"
        empty="Aucune fiche pour l’instant. Ajoutez le dirigeant, puis les responsables de chaque service."
        items={rows.map((r) => ({
          id: r.id as string,
          title: `${r.first_name} ${r.last_name}`,
          subtitle: [r.job_title, depts.get(r.department_id as string)].filter(Boolean).join(' · ') || null,
          status: r.publication_status as 'draft' | 'published',
          thumbUrl: urls.get(r.photo_media_id as string) ?? null,
          icon: 'user' as const,
        }))}
      />

      <Card>
        <h2 className="font-titre text-lg font-semibold">Départements</h2>
        <p className="mt-1 text-[15px] text-ardoise">Sur votre page, l’équipe est regroupée par département.</p>
        {depts.size > 0 ? (
          <ul className="mt-4 flex flex-col divide-y divide-bordure">
            {[...depts].map(([id, name]) => (
              <li key={id} className="flex items-center justify-between gap-3 py-1">
                <span className="text-[15px] font-medium">{name}</span>
                <form action={deleteDepartment}>
                  <input type="hidden" name="id" value={id} />
                  <ConfirmButton
                    message={`Supprimer le département « ${name} » ? Ses fiches seront conservées, sans département.`}
                    aria-label={`Supprimer le département ${name}`}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-ardoise hover:bg-neige hover:text-encre"
                  >
                    <Icon name="trash" />
                  </ConfirmButton>
                </form>
              </li>
            ))}
          </ul>
        ) : null}
        <form action={addDepartment} className="mt-4 flex gap-2">
          <label htmlFor="departement" className="sr-only">
            Nom du département
          </label>
          <input
            id="departement"
            name="name"
            required
            maxLength={60}
            placeholder="Direction, Technique, Commercial…"
            className="h-11 min-w-0 flex-1 rounded-xl border border-bordure bg-white px-3.5 text-[15px] outline-none focus:border-vert"
          />
          <SecondaryButton type="submit">Ajouter</SecondaryButton>
        </form>
      </Card>
    </div>
  )
}

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Team searchParams={searchParams} />
    </Suspense>
  )
}
