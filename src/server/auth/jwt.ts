// Edge/proxy-safe token helpers (no DB, no Node-only APIs).
import { SignJWT, jwtVerify } from "jose";

export const STAFF_COOKIE = "nd_staff";
export const PATIENT_COOKIE = "nd_patient";

export type StaffToken = { sid: string; sub: string; kind: "STAFF"; role: string };
export type PatientToken = { sid: string; sub: string; kind: "PATIENT" };
export type SessionToken = StaffToken | PatientToken;

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET must be set (16+ chars)");
  return new TextEncoder().encode(s);
}

export async function signToken(payload: SessionToken, expiresAt: Date) {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(secret());
}

export async function verifyToken<T extends SessionToken>(token: string | undefined): Promise<T | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload as unknown as T;
  } catch {
    return null;
  }
}
