import "server-only";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { verifyPassword } from "./password";

// Simple in-memory throttle per email (per server instance), shared by the web and mobile sign-in.
// Pair with a WAF/rate limiter in production.
const attempts = new Map<string, { count: number; until: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const DUMMY_HASH = "$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva";

export type StaffCredentialResult = { ok: true; user: User } | { ok: false; error: string };

/** Checks an email + password for an active staff user. Never says which part was wrong. */
export async function checkStaffCredentials(rawEmail: unknown, rawPassword: unknown): Promise<StaffCredentialResult> {
  const email = String(rawEmail ?? "").trim().toLowerCase().slice(0, 200);
  const password = String(rawPassword ?? "").slice(0, 200);
  const now = Date.now();
  const a = attempts.get(email);
  if (a && a.count >= 5 && a.until > now) return { ok: false, error: "Too many attempts. Try again in 15 minutes." };

  const user = email ? await db.user.findUnique({ where: { email } }) : null;
  // Always run a bcrypt compare to keep timing similar whether or not the user exists.
  const ok = await verifyPassword(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok || !user.active) {
    const next = a && a.until > now ? a.count + 1 : 1;
    attempts.set(email, { count: next, until: now + WINDOW_MS });
    return { ok: false, error: "Invalid email or password." };
  }
  attempts.delete(email);
  return { ok: true, user };
}
