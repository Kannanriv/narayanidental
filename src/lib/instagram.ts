/** Instagram post / reel links: parsing what staff paste, and building the URLs the website uses. */

const CODE = /^[A-Za-z0-9_-]{5,40}$/;
const LINK = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/(?:[A-Za-z0-9._]+\/)?(?:reels?|p|tv)\/([A-Za-z0-9_-]{5,40})(?:[/?#].*)?$/i;

export const MAX_REELS = 12;

/** The shortcode of an Instagram reel or post link (or a bare shortcode); null for anything else. */
export function instagramCode(input: string): string | null {
  const v = input.trim();
  if (!v) return null;
  const m = LINK.exec(v);
  if (m) return m[1];
  return CODE.test(v) ? v : null;
}

/** One link per line → unique shortcodes in order (at most {@link MAX_REELS}), plus the lines that weren't links. */
export function parseReelList(text: string): { codes: string[]; bad: string[] } {
  const codes: string[] = [];
  const bad: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const v = line.trim();
    if (!v) continue;
    const code = instagramCode(v);
    if (!code) bad.push(v);
    else if (!codes.includes(code) && codes.length < MAX_REELS) codes.push(code);
  }
  return { codes, bad };
}

export const reelUrl = (code: string) => `https://www.instagram.com/reel/${code}/`;
export const reelEmbedUrl = (code: string) => `https://www.instagram.com/reel/${code}/embed/`;

const RESERVED = new Set(["p", "reel", "reels", "tv", "explore", "stories", "accounts"]);

/** The account name in an Instagram profile link ("narayanidental"); null for anything else. */
export function instagramHandle(url: string | null | undefined): string | null {
  const m = /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:[?#].*)?$/i.exec(url?.trim() ?? "");
  return m && !RESERVED.has(m[1].toLowerCase()) ? m[1] : null;
}
