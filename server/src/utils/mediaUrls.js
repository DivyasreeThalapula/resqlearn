/**
 * Safe media URLs for lesson content and thumbnails.
 *
 * - Only https:// links to a real domain name (no IP addresses, localhost or
 *   other schemes such as javascript: or data:).
 * - Videos must be a YouTube or Vimeo link, or a direct .mp4/.webm/.ogg file.
 *   The frontend never embeds the raw URL: it builds the player address from
 *   the parsed video ID, so only known players can be embedded.
 */
const MAX_URL_LENGTH = 2048;
const DOMAIN = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com"]);
const VIMEO_HOSTS = new Set(["vimeo.com", "www.vimeo.com", "player.vimeo.com"]);

const parseHttpsUrl = (value) => {
  if (typeof value !== "string" || value.length > MAX_URL_LENGTH) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || !DOMAIN.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
};

export const isSafeImageUrl = (value) => parseHttpsUrl(value) !== null;

/** Returns { provider: "youtube" | "vimeo", id } or { provider: "file", url }, or null if not allowed. */
export const parseVideoUrl = (value) => {
  const url = parseHttpsUrl(value);
  if (!url) return null;
  const host = url.hostname.toLowerCase();

  if (host === "youtu.be" || YOUTUBE_HOSTS.has(host)) {
    const id =
      host === "youtu.be"
        ? url.pathname.slice(1)
        : url.pathname === "/watch"
          ? (url.searchParams.getAll("v").length === 1 ? url.searchParams.get("v") : null)
          : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)$/)?.[1];
    return id && YOUTUBE_ID.test(id) ? { provider: "youtube", id } : null;
  }

  if (VIMEO_HOSTS.has(host)) {
    const id = url.pathname.match(/^\/(?:video\/)?(\d{6,12})$/)?.[1];
    return id ? { provider: "vimeo", id } : null;
  }

  if (/\.(mp4|webm|ogg)$/i.test(url.pathname)) return { provider: "file", url: url.href };
  return null;
};

export const isSafeVideoUrl = (value) => parseVideoUrl(value) !== null;
