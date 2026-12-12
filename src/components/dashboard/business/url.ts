export type Params = Record<string, string | string[] | undefined>;

/** First value of a search param. */
export const sp = (params: Params, key: string) => {
  const v = params[key];
  return (Array.isArray(v) ? v[0] : v) ?? "";
};

/** Builds `base?query` from current params plus overrides (empty/null removes a key). Page resets unless overridden. */
export function hrefWith(base: string, params: Params, overrides: Record<string, string | number | null | undefined> = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    const val = Array.isArray(v) ? v[0] : v;
    // Keep explicitly-empty keys: some pages treat "?from=" (cleared) differently from no key (default).
    if (val !== undefined) q.set(k, val);
  }
  if (!("page" in overrides)) q.delete("page");
  for (const [k, v] of Object.entries(overrides)) {
    if (v === null || v === undefined || v === "") q.delete(k);
    else q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export function pageOf(params: Params) {
  const n = Number(sp(params, "page"));
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export const PAGE_SIZE = 25;
