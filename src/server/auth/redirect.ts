/**
 * Only allow relative in-app redirects (prevents open redirects).
 * Rejects "//host", "/\host" and control characters, since browsers strip tab/CR/LF ("/\t/evil.com" → "//evil.com").
 */
export function safeNext(next: unknown, fallback: string) {
  return typeof next === "string" && /^\/(?![/\\])[^\x00-\x1f\x7f\\]*$/.test(next) ? next : fallback;
}
