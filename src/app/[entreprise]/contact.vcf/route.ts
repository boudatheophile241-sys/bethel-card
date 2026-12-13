import { getPublicPage, normalizeSlug, siteUrl } from '@/lib/public/page-data'
import { buildVCard, vcardResponse } from '@/lib/public/vcard'

// Fiche contact de l'entreprise. En version minimale : nom, téléphone, WhatsApp
// seulement (CLAUDE.md § 3, expiration).
export async function GET(_request: Request, { params }: { params: Promise<{ entreprise: string }> }) {
  const slug = normalizeSlug((await params).entreprise)
  const page = slug ? await getPublicPage(slug) : null
  if (!page || page.state === 'suspended') return new Response('Introuvable', { status: 404 })

  const org = page.org
  const full = page.state === 'full' ? page.org : null
  const phones = [
    ...(org.whatsapp ? [{ number: org.whatsapp, type: 'cell' as const }] : []),
    ...[org.phone, ...(full?.extra_phones ?? [])].filter((p): p is string => !!p).map((number) => ({ number, type: 'work' as const })),
  ]
  const card = buildVCard({
    organization: org.name,
    phones,
    email: full?.email,
    url: siteUrl(`/${org.slug}`),
    address: full?.address,
    city: full?.city,
    note: full?.tagline,
  })
  return vcardResponse(card, org.name)
}
