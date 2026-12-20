import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createPatientSession, createStaffSession } from "@/server/auth/session";
import { verifyHandoff } from "@/server/mobile/handoff";
import { siteUrl } from "@/server/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Opens a web session from a short-lived app handoff link, then goes to the requested page. */
export async function GET(req: Request) {
  // Redirect on the configured site address (the request URL can be a bind address such as 0.0.0.0).
  const url = new URL(siteUrl() + "/");
  const claims = await verifyHandoff(new URL(req.url).searchParams.get("t"));
  const fail = (path: string) => NextResponse.redirect(new URL(path, url), { headers: { "Cache-Control": "no-store" } });
  if (!claims) return fail("/auth/login?expired=1");

  const session = await db.session.findUnique({ where: { id: claims.sid }, include: { user: true } });
  const live = session && session.expiresAt > new Date() && session.kind === claims.kind;
  if (!live) return fail(claims.kind === "STAFF" ? "/auth/staff-login" : "/auth/login");

  if (claims.kind === "STAFF") {
    if (!session.user || !session.user.active) return fail("/auth/staff-login");
    await createStaffSession(session.user.id, session.user.role);
  } else {
    if (!session.accountId) return fail("/auth/login");
    await createPatientSession(session.accountId);
  }
  return NextResponse.redirect(new URL(claims.next, url), { headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
