import "server-only";
import { NextResponse } from "next/server";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import type { ActionState } from "@/lib/validators";
import { can, type Permission } from "@/server/auth/permissions";
import { getPatientAccount, getStaff, type PatientAccountWithPatients, type StaffUser } from "@/server/auth/session";
import { BookingError } from "@/server/appointments/service";
import { activePatients } from "@/server/portal/context";

/*
 * Shared plumbing for the mobile app API (/api/mobile/v1).
 *
 * - Errors are always `{ error: { code, message, fields? } }` with a matching HTTP status.
 * - Auth: the app sends `Authorization: Bearer <session token>`; `getStaff`/`getPatientAccount` accept it.
 * - Mutations reuse the web app's server actions through `runFormAction`, so validation, audit
 *   logging and notifications are identical on the web and on the phone.
 */

export type ErrorCode = "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION" | "CONFLICT" | "BAD_REQUEST" | "SERVER";

const STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VALIDATION: 422,
  CONFLICT: 409,
  BAD_REQUEST: 400,
  SERVER: 500,
};

export class ApiError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const NO_STORE = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: NO_STORE });
}

export function errorResponse(code: ErrorCode, message: string, fields?: Record<string, string>) {
  return json({ error: { code, message, ...(fields && Object.keys(fields).length ? { fields } : {}) } }, STATUS[code]);
}

type Ctx<P> = { params: Promise<P> };

/** Wraps a route handler: maps thrown ApiError/BookingError to JSON errors, hides anything else behind a 500. */
export function handler<P = Record<string, never>>(fn: (req: Request, params: P) => Promise<Response>) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      return await fn(req, ctx?.params ? await ctx.params : ({} as P));
    } catch (e) {
      if (e instanceof ApiError) return errorResponse(e.code, e.message, e.fields);
      if (e instanceof BookingError) return errorResponse("CONFLICT", e.message);
      if (isRedirectError(e)) return errorResponse("FORBIDDEN", "You can't do that from the app.");
      // Never log request bodies: they can hold patient data.
      console.error("[mobile-api]", new URL(req.url).pathname, e instanceof Error ? e.message : e);
      return errorResponse("SERVER", "Something went wrong. Try again.");
    }
  };
}

// ───────────────────────── auth guards ─────────────────────────

/** Signed-in staff user, optionally with a permission. Throws 401/403. */
export async function requireApiStaff(perm?: Permission): Promise<StaffUser> {
  const user = await getStaff();
  if (!user) throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
  if (perm && !can(user.role, perm)) throw new ApiError("FORBIDDEN", "Your role doesn't have access to this.");
  return user;
}

/** Signed-in patient account. Throws 401. */
export async function requireApiPatient(): Promise<PatientAccountWithPatients> {
  const account = await getPatientAccount();
  if (!account) throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
  return account;
}

/**
 * Patient (self or family member) on the signed-in account. Never trusts the id from the app:
 * an id that isn't on this account is a 404, so other people's records can't be probed.
 */
export async function requireOwnApiPatient(patientId: string | null | undefined, opts: { registered?: boolean } = {}) {
  const account = await requireApiPatient();
  const patients = activePatients(account);
  const patient = patientId
    ? patients.find((p) => p.id === patientId)
    : (patients.find((p) => p.relation === "Self" && p.registrationComplete) ?? patients.find((p) => p.registrationComplete));
  if (!patient) throw new ApiError("NOT_FOUND", "We couldn't find that family member on your account.");
  if (opts.registered && !patient.registrationComplete) throw new ApiError("FORBIDDEN", "Finish registration first.");
  return { account, patient };
}

// ───────────────────────── input ─────────────────────────

export async function readJson(req: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError("BAD_REQUEST", "The request body must be JSON.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError("BAD_REQUEST", "The request body must be a JSON object.");
  return body as Record<string, unknown>;
}

export function query(req: Request) {
  return new URL(req.url).searchParams;
}

export function intParam(v: string | null, fallback: number, min: number, max: number) {
  const n = Number(v);
  return Number.isInteger(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** JSON body → FormData, the way an HTML form would send it (booleans as "on", arrays as repeated keys, objects as JSON). */
export function toFormData(fields: Record<string, unknown>, files: Record<string, File | null | undefined> = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined || value === null || value === false) continue;
    if (value === true) form.set(key, "on");
    else if (Array.isArray(value)) {
      if (value.every((v) => typeof v === "string" || typeof v === "number")) for (const v of value) form.append(key, String(v));
      else form.set(key, JSON.stringify(value));
    } else if (typeof value === "object") form.set(key, JSON.stringify(value));
    else form.set(key, String(value));
  }
  for (const [key, file] of Object.entries(files)) if (file) form.set(key, file);
  return form;
}

// ───────────────────────── server-action bridge ─────────────────────────

export type ActionOutcome = { ok: true; message?: string; redirect?: string };

type StateAction = (prev: never, form: FormData) => Promise<unknown>;
type PlainAction = (form: FormData) => Promise<unknown>;

/** Path of a NEXT_REDIRECT error (digest `NEXT_REDIRECT;type;url;status;`). */
function redirectTarget(e: unknown) {
  if (!isRedirectError(e)) return null;
  const parts = e.digest.split(";");
  return parts.slice(2, -2).join(";") || "/";
}

function settle(state: unknown, redirect?: string): ActionOutcome {
  const s = (state ?? null) as (NonNullable<ActionState> & { values?: unknown }) | null;
  if (s && (s.ok === false || (s.error && s.ok !== true))) {
    throw new ApiError("VALIDATION", s.error ?? "Check the highlighted fields.", s.fields);
  }
  return { ok: true, ...(s?.message ? { message: s.message } : {}), ...(redirect ? { redirect } : {}) };
}

/**
 * Runs a web form action `(prev, form)` with JSON input. A returned error becomes a 422 (with field errors);
 * a redirect after success is returned as `redirect` so the caller can pick out new ids.
 * Callers must check auth first (requireApiStaff / requireOwnApiPatient): an auth redirect here becomes a 403.
 */
export async function runFormAction(action: StateAction, fields: Record<string, unknown>, files?: Record<string, File | null | undefined>) {
  const form = toFormData(fields, files);
  try {
    return settle(await action(null as never, form));
  } catch (e) {
    const target = redirectTarget(e);
    if (target === null) throw e;
    if (/^\/auth\/|[?&]denied=1/.test(target) || target === "/portal" || target === "/admin/patients") {
      throw new ApiError(target.startsWith("/auth/") ? "UNAUTHENTICATED" : "NOT_FOUND", "That record isn't available.");
    }
    return settle(null, target);
  }
}

/** Runs a web form action that takes only `(form)` and returns nothing. */
export async function runPlainAction(action: PlainAction, fields: Record<string, unknown>) {
  return runFormAction(((_: never, form: FormData) => action(form)) as StateAction, fields);
}

/** Runs a bound action that returns ActionState (e.g. `recordPaymentAction.bind(null, id)`). */
export async function runStateAction(fn: () => Promise<ActionState>) {
  try {
    return settle(await fn());
  } catch (e) {
    const target = redirectTarget(e);
    if (target === null) throw e;
    return settle(null, target);
  }
}

/** Last path segment of a redirect target, without the query: `/admin/patients/abc?x=1` → `abc`. */
export function idFromRedirect(target: string | undefined, prefix: string) {
  if (!target) return null;
  const path = target.split("?")[0];
  return path.startsWith(prefix) ? path.slice(prefix.length).split("/")[0] || null : null;
}
