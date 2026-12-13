import { getPublicPage, normalizeSlug, siteUrl } from '@/lib/public/page-data'
import { buildVCard, vcardResponse } from '@/lib/public/vcard'

// Fiche contact d'un collaborateur : seulement si sa page est publiée.
export async function GET(_request: Request, { params }: { params: Promise<{ entreprise: string; membre: string }> }) {
  const { entreprise, membre } = await params
  const slug = normalizeSlug(entreprise)
  const page = slug ? await getPublicPage(slug) : null
  const member =
    page?.state === 'full' ? page.team.find((m) => m.slug === decodeURIComponent(membre).toLowerCase() && m.has_own_page) : null
  if (!page || page.state !== 'full' || !member) return new Response('Introuvable', { status: 404 })

  const phones = [
    ...(member.whatsapp ? [{ number: member.whatsapp, type: 'cell' as const }] : []),
    ...(member.phone ? [{ number: member.phone, type: 'work' as const }] : []),
  ]
  // Sans numéro personnel affiché : le numéro de l'entreprise.
  if (phones.length === 0 && page.org.whatsapp) phones.push({ number: page.org.whatsapp, type: 'work' })

  const card = buildVCard({
    firstName: member.first_name,
    lastName: member.last_name,
    organization: page.org.name,
    title: member.job_title,
    phones,
    email: member.email,
    url: siteUrl(`/${page.org.slug}/${member.slug}`),
  })
  return vcardResponse(card, `${member.first_name} ${member.last_name}`)
}
