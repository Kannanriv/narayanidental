import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { safeNext } from "@/server/auth/redirect";
import { siteUrl } from "@/server/settings";

/*
 * App → browser handoff. The app is signed in with a bearer token, but some flows run on the web
 * (Cashfree checkout, the full staff console). The app asks for a short-lived link; opening it in the
 * phone's browser starts a normal cookie session for the same person and lands on `next`.
 *
 * The handoff token is signed with a separate audience, so it can never be used as a session token,
 * and it is only honoured while the app session it came from is still valid.
 */

const AUDIENCE = "nd-app-handoff";
export const HANDOFF_TTL_SECONDS = 120;

export type HandoffClaims = { sid: string; kind: "STAFF" | "PATIENT"; next: string };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET must be set (16+ chars)");
  return new TextEncoder().encode(s);
}

/** Paths a handoff may open, per kind. */
export function allowedNext(kind: HandoffClaims["kind"], next: unknown) {
  const fallback = kind === "STAFF" ? "/admin" : "/portal";
  const path = safeNext(next, fallback);
  // /api/files/<id> still checks access per file, so opening a PDF in the browser is safe for both kinds.
  const ok = kind === "STAFF" ? /^\/(admin|print|api\/files)(\/|\?|$)/.test(path) : /^\/(portal|print|pay|api\/files)(\/|\?|$)/.test(path);
  return ok ? path : fallback;
}

// Claim names deliberately differ from session tokens (`sid`/`kind`), so a handoff token can never be
// mistaken for a session by verifyToken, which does not check the audience.
export async function signHandoff(claims: HandoffClaims) {
  return new SignJWT({ hsid: claims.sid, hkind: claims.kind, next: allowedNext(claims.kind, claims.next) })
    .setProtectedHeader({ alg: "HS256" })
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${HANDOFF_TTL_SECONDS}s`)
    .sign(secret());
}

export async function verifyHandoff(token: string | null | undefined): Promise<HandoffClaims | null> {
  if (!token || token.length > 2000) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { audience: AUDIENCE });
    const { hsid: sid, hkind: kind, next } = payload as { hsid?: unknown; hkind?: unknown; next?: unknown };
    if (typeof sid !== "string" || (kind !== "STAFF" && kind !== "PATIENT")) return null;
    return { sid, kind, next: allowedNext(kind, next) };
  } catch {
    return null;
  }
}

export const handoffUrl = (token: string) => `${siteUrl()}/auth/app-handoff?t=${encodeURIComponent(token)}`;
