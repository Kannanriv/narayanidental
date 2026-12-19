import { audit } from "@/server/audit";
import { MOBILE_STAFF_TTL_MS, issueStaffToken } from "@/server/auth/session";
import { checkStaffCredentials } from "@/server/auth/staff-login";
import { db } from "@/lib/db";
import { ApiError, handler, json, readJson } from "@/server/mobile/http";
import { staffMeView } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Staff sign-in: `{ email, password }` → `{ token, expiresAt, me }`. Same throttle as the web sign-in. */
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const res = await checkStaffCredentials(body.email, body.password);
  if (!res.ok) throw new ApiError("UNAUTHENTICATED", res.error);
  const { token, expiresAt } = await issueStaffToken(res.user.id, res.user.role, { ttlMs: MOBILE_STAFF_TTL_MS, client: "mobile-app" });
  await audit({ user: res.user, action: "auth.login", entity: "User", entityId: res.user.id, details: { client: "mobile" } });
  const user = await db.user.findUniqueOrThrow({ where: { id: res.user.id }, include: { doctor: true } });
  return json({ token, expiresAt, me: staffMeView(user) });
});
