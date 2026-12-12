import { Suspense } from 'react'
import { openingHoursSchema } from '@/lib/content/schemas'
import { mediaUrls, requireEditor } from '@/lib/content/server'
import { OrganizationForm } from './form'

async function Organization() {
  const { membership, supabase } = await requireEditor()
  const { data: org, error } = await supabase
    .from('organizations')
    .select(
      'name, slug, sector, tagline, description, about, whatsapp, phone, extra_phones, email, website_url, address, city, service_area, directions_url, opening_hours, key_figures, logo_media_id, cover_media_id',
    )
    .eq('id', membership.organizationId)
    .single()
  if (error || !org) throw new Error('Lecture de l’entreprise impossible.')
  const urls = await mediaUrls(supabase, [org.logo_media_id as string | null, org.cover_media_id as string | null])
  const hours = openingHoursSchema.safeParse(org.opening_hours)

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-titre text-2xl font-semibold">Entreprise</h1>
        <p className="mt-1 text-[15px] text-ardoise">Les informations générales de votre page bethelcard.com/{org.slug as string}.</p>
      </div>
      <OrganizationForm
        org={{
          name: org.name as string,
          slug: org.slug as string,
          sector: org.sector as string | null,
          tagline: org.tagline as string | null,
          description: org.description as string | null,
          about: org.about as string | null,
          whatsapp: org.whatsapp as string | null,
          phone: org.phone as string | null,
          extra_phones: (org.extra_phones as string[] | null) ?? [],
          email: org.email as string | null,
          website_url: org.website_url as string | null,
          address: org.address as string | null,
          city: org.city as string | null,
          service_area: org.service_area as string | null,
          directions_url: org.directions_url as string | null,
          opening_hours: hours.success ? hours.data : null,
          key_figures: (org.key_figures as { value: string; label: string }[] | null) ?? [],
          logoUrl: urls.get(org.logo_media_id as string) ?? null,
          coverUrl: urls.get(org.cover_media_id as string) ?? null,
        }}
      />
    </div>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-ardoise">Chargement…</p>}>
      <Organization />
    </Suspense>
  )
}
