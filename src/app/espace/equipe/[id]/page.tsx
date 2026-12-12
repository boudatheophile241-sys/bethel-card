import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { TextLink } from '@/components/ui'
import { mediaUrls, requireEditor } from '@/lib/content/server'
import { ProfileForm } from '../form'

type Params = Promise<{ id: string }>

async function Editor({ params }: { params: Params }) {
  const { id } = await params
  const { membership, supabase } = await requireEditor()
  const orgId = membership.organizationId
  const isNew = id === 'nouveau'
  if (!isNew && !/^[0-9a-f-]{36}$/.test(id)) notFound()

  const [{ data: profile }, { data: departments }] = await Promise.all([
    isNew
      ? Promise.resolve({ data: null })
      : supabase
          .from('member_profiles')
          .select(
            'id, first_name, last_name, slug, job_title, department_id, phone, whatsapp, email, bio, has_own_page, receives_leads, publication_status, photo_media_id',
          )
          .eq('id', id)
          .eq('organization_id', orgId)
          .is('deleted_at', null)
          .maybeSingle(),
    supabase.from('departments').select('id, name').eq('organization_id', orgId).order('position'),
  ])
  if (!isNew && !profile) notFound()
  const urls = await mediaUrls(supabase, [profile?.photo_media_id as string | null])

  return (
    <div className="flex flex-col gap-5">
      <TextLink href="/espace/equipe" className="text-sm">
        Retour à l’équipe
      </TextLink>
      <h1 className="font-titre text-2xl font-semibold">{isNew ? 'Nouvelle fiche' : 'Modifier la fiche'}</h1>
      <ProfileForm
        orgSlug={membership.organization.slug}
        departments={(departments ?? []).map((d) => ({ id: d.id as string, name: d.name as string }))}
        profile={
          profile
            ? {
                id: profile.id as string,
                first_name: profile.first_name as string,
                last_name: profile.last_name as string,
                slug: profile.slug as string,
                job_title: profile.job_title as string | null,
                department_id: profile.department_id as string | null,
                phone: profile.phone as string | null,
                whatsapp: profile.whatsapp as string | null,
                email: profile.email as string | null,
                bio: profile.bio as string | null,
                has_own_page: profile.has_own_page as boolean,
                receives_leads: profile.receives_leads as boolean,
                publication_status: profile.publication_status as 'draft' | 'published',
                photoUrl: urls.get(profile.photo_media_id as string) ?? null,
              }
            : null
        }
      />
    </div>
  )
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Editor params={params} />
    </Suspense>
  )
}
