/** Pure helpers for YouTube links entered in the CMS. */

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts the 11-character video id from any common YouTube URL form
 * (watch?v=, youtu.be/, shorts/, embed/, live/, youtube-nocookie) or a bare id.
 * Returns null when nothing valid is found.
 */
export function parseYouTubeId(input: string | null | undefined): string | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;
  if (ID_RE.test(raw)) return raw;

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, "").toLowerCase();
  let candidate: string | null = null;

  if (host === "youtu.be") {
    candidate = url.pathname.split("/")[1] ?? null;
  } else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const v = url.searchParams.get("v");
    if (v) candidate = v;
    else {
      const [, kind, id] = url.pathname.split("/");
      if (["shorts", "embed", "live", "v", "e"].includes(kind ?? "")) candidate = id ?? null;
    }
  }
  return candidate && ID_RE.test(candidate) ? candidate : null;
}

export const youTubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
export const youTubeEmbed = (id: string) => `https://www.youtube-nocookie.com/embed/${id}`;
