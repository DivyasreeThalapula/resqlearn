// Mirrors server/src/utils/mediaUrls.js. Videos are only ever embedded through
// players built from a parsed ID, never by putting a raw URL into an iframe.
const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com'])
const VIMEO_HOSTS = new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'])

const parseHttpsUrl = (value) => {
  if (typeof value !== 'string' || value.length > 2048) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || url.username || url.password || !DOMAIN.test(url.hostname)) return null
    return url
  } catch {
    return null
  }
}

export const isSafeImageUrl = (value) => parseHttpsUrl(value) !== null

export const parseVideoUrl = (value) => {
  const url = parseHttpsUrl(value)
  if (!url) return null
  const host = url.hostname.toLowerCase()

  if (host === 'youtu.be' || YOUTUBE_HOSTS.has(host)) {
    let id
    if (host === 'youtu.be') id = url.pathname.slice(1)
    else if (url.pathname === '/watch') id = url.searchParams.getAll('v').length === 1 ? url.searchParams.get('v') : null
    else id = url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)$/)?.[1]
    return id && YOUTUBE_ID.test(id) ? { provider: 'youtube', id } : null
  }

  if (VIMEO_HOSTS.has(host)) {
    const id = url.pathname.match(/^\/(?:video\/)?(\d{6,12})$/)?.[1]
    return id ? { provider: 'vimeo', id } : null
  }

  if (/\.(mp4|webm|ogg)$/i.test(url.pathname)) return { provider: 'file', url: url.href }
  return null
}

/** The player address for an embeddable video, or null for a direct video file. */
export const embedUrlFor = (video) => {
  if (video?.provider === 'youtube') return `https://www.youtube-nocookie.com/embed/${video.id}`
  if (video?.provider === 'vimeo') return `https://player.vimeo.com/video/${video.id}`
  return null
}
