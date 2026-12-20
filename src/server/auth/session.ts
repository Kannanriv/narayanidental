import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { can, type Permission } from "@/server/auth/permissions";
import { PATIENT_COOKIE, STAFF_COOKIE, signToken, verifyToken, type PatientToken, type StaffToken } from "./jwt";

const STAFF_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const PATIENT_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

async function setCookie(name: string, token: string, expires: Date) {
  (await cookies()).set(name, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

/** Staff on the mobile app stay signed in for a week (the token lives in the phone's secure store). */
export const MOBILE_STAFF_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type IssueOpts = { ttlMs?: number; client?: string };

/** Creates a DB session and returns its signed token. Web callers put it in a cookie; the mobile API returns it. */
export async function issueStaffToken(userId: string, role: string, opts: IssueOpts = {}) {
  const expiresAt = new Date(Date.now() + (opts.ttlMs ?? STAFF_TTL_MS));
  const ua = (opts.client ?? (await headers()).get("user-agent"))?.slice(0, 250);
  const session = await db.session.create({ data: { kind: "STAFF", userId, expiresAt, userAgent: ua } });
  await db.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
  return { token: await signToken({ sid: session.id, sub: userId, kind: "STAFF", role }, expiresAt), expiresAt, sessionId: session.id };
}

export async function issuePatientToken(accountId: string, opts: IssueOpts = {}) {
  const expiresAt = new Date(Date.now() + (opts.ttlMs ?? PATIENT_TTL_MS));
  const ua = (opts.client ?? (await headers()).get("user-agent"))?.slice(0, 250);
  const session = await db.session.create({ data: { kind: "PATIENT", accountId, expiresAt, userAgent: ua } });
  return { token: await signToken({ sid: session.id, sub: accountId, kind: "PATIENT" }, expiresAt), expiresAt, sessionId: session.id };
}

export async function createStaffSession(userId: string, role: string) {
  const { token, expiresAt } = await issueStaffToken(userId, role);
  await setCookie(STAFF_COOKIE, token, expiresAt);
}

export async function createPatientSession(accountId: string) {
  const { token, expiresAt } = await issuePatientToken(accountId);
  await setCookie(PATIENT_COOKIE, token, expiresAt);
}

/** `Authorization: Bearer <token>` sent by the mobile app, or undefined. */
async function bearerToken() {
  const h = (await headers()).get("authorization");
  const m = h?.match(/^Bearer\s+(\S+)$/i);
  return m ? m[1] : undefined;
}

/** The browser's session cookie, else the mobile app's bearer token. Both carry the same signed session JWT. */
async function sessionTokenFor(cookieName: string) {
  return (await cookies()).get(cookieName)?.value ?? (await bearerToken());
}

/** Ends the session behind the request's bearer token (mobile sign-out). */
export async function destroyBearerSession() {
  const token = await verifyToken(await bearerToken());
  if (token) await db.session.deleteMany({ where: { id: token.sid } });
  return !!token;
}

/** Current staff user (validated against the DB session), or null. */
export const getStaff = cache(async () => {
  const token = await verifyToken<StaffToken>(await sessionTokenFor(STAFF_COOKIE));
  if (!token || token.kind !== "STAFF") return null;
  const session = await db.session.findUnique({
    where: { id: token.sid },
    include: { user: { include: { doctor: true } } },
  });
  if (!session || session.expiresAt < new Date() || !session.user || !session.user.active) return null;
  return session.user;
});

export type StaffUser = NonNullable<Awaited<ReturnType<typeof getStaff>>>;

/** Current patient account with its patients (self first), or null. */
export const getPatientAccount = cache(async () => {
  const token = await verifyToken<PatientToken>(await sessionTokenFor(PATIENT_COOKIE));
  if (!token || token.kind !== "PATIENT") return null;
  const session = await db.session.findUnique({
    where: { id: token.sid },
    include: { account: { include: { patients: { orderBy: { createdAt: "asc" }, include: { medicalHistory: true } } } } },
  });
  if (!session || session.expiresAt < new Date() || !session.account) return null;
  return session.account;
});

export type PatientAccountWithPatients = NonNullable<Awaited<ReturnType<typeof getPatientAccount>>>;

/** Use in admin pages/actions. Redirects to login, or to /admin if the role lacks the permission. */
export async function requireStaff(perm?: Permission): Promise<StaffUser> {
  const user = await getStaff();
  if (!user) redirect("/auth/staff-login");
  if (perm && !can(user.role, perm)) redirect("/admin?denied=1");
  return user;
}

/** Gate by explicit roles (e.g. requireRole("ADMIN", "DOCTOR")). Prefer requireStaff(permission) where a permission fits. */
export async function requireRole(...roles: Role[]): Promise<StaffUser> {
  const user = await getStaff();
  if (!user) redirect("/auth/staff-login");
  if (roles.length && !roles.includes(user.role)) redirect("/admin?denied=1");
  return user;
}

/** Whoever is signed in on this browser (staff and/or patient). */
export async function getSession() {
  const [staff, patient] = await Promise.all([getStaff(), getPatientAccount()]);
  return { staff, patient };
}

/** Use in portal pages/actions. */
export async function requirePatient(): Promise<PatientAccountWithPatients> {
  const account = await getPatientAccount();
  if (!account) redirect("/auth/login");
  return account;
}

/** Ensures the patient id belongs to the logged-in account (self or family member). */
export async function requireOwnPatient(patientId: string) {
  const account = await requirePatient();
  const patient = account.patients.find((p) => p.id === patientId);
  if (!patient) redirect("/portal");
  return { account, patient };
}

export async function destroySession(kind: "STAFF" | "PATIENT") {
  const store = await cookies();
  const name = kind === "STAFF" ? STAFF_COOKIE : PATIENT_COOKIE;
  const token = await verifyToken(store.get(name)?.value);
  if (token) await db.session.deleteMany({ where: { id: token.sid } });
  store.delete(name);
}
