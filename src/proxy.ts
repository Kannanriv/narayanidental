import { NextResponse, type NextRequest } from "next/server";
import { PATIENT_COOKIE, STAFF_COOKIE, verifyToken } from "@/server/auth/jwt";

/**
 * Coarse route gating only (signature + expiry of the session cookie).
 * Every page and server action still authorizes against the DB session (defense in depth).
 */
export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname.startsWith("/admin")) {
    const token = await verifyToken(req.cookies.get(STAFF_COOKIE)?.value);
    if (!token || token.kind !== "STAFF") return redirectTo(req, "/auth/staff-login", pathname + search);
  }

  if (pathname.startsWith("/portal")) {
    const token = await verifyToken(req.cookies.get(PATIENT_COOKIE)?.value);
    if (!token || token.kind !== "PATIENT") return redirectTo(req, "/auth/login", pathname + search);
  }

  return NextResponse.next();
}

function redirectTo(req: NextRequest, path: string, next: string) {
  const url = req.nextUrl.clone();
  url.pathname = path;
  url.search = `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/admin/:path*", "/portal/:path*"],
};
