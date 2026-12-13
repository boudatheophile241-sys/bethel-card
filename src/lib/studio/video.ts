// Vidéos du bloc « Vidéo » (studio-v1 § 3.10) : liens YouTube ou Facebook en
// https seulement. Aucune requête vers ces services avant le clic du visiteur.

export type VideoLink = { provider: 'youtube'; id: string; url: string } | { provider: 'facebook'; url: string }

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'])
const FACEBOOK_HOSTS = new Set(['facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com', 'fb.watch'])
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

export function parseVideo(raw: string | undefined): VideoLink | null {
  if (!raw) return null
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.username || url.password) return null
  const host = url.hostname.toLowerCase()

  if (YOUTUBE_HOSTS.has(host)) {
    const parts = url.pathname.split('/').filter(Boolean)
    const id =
      host === 'youtu.be'
        ? parts[0]
        : parts[0] === 'watch'
          ? url.searchParams.get('v')
          : parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live'
            ? parts[1]
            : null
    return id && YOUTUBE_ID.test(id) ? { provider: 'youtube', id, url: `https://www.youtube.com/watch?v=${id}` } : null
  }
  if (FACEBOOK_HOSTS.has(host)) return { provider: 'facebook', url: url.toString() }
  return null
}

/** Lecteur YouTube en mode sans cookie, chargé seulement au clic. */
export function youtubeEmbed(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`
}
