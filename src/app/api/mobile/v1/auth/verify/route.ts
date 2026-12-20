import { db } from "@/lib/db";
import { otpSchema, phoneSchema } from "@/lib/validators";
import { verifyOtp } from "@/server/auth/otp";
import { issuePatientToken } from "@/server/auth/session";
import { ApiError, handler, json, readJson } from "@/server/mobile/http";
import { findOrCreateAccount } from "@/server/patients/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Patient sign-in step 2: `{ phone, code }` → `{ token, expiresAt, needsRegistration }`. */
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const phone = phoneSchema.safeParse(typeof body.phone === "string" ? body.phone : "");
  if (!phone.success) throw new ApiError("VALIDATION", phone.error.issues[0].message, { phone: phone.error.issues[0].message });
  const code = otpSchema.safeParse(typeof body.code === "string" ? body.code : "");
  if (!code.success) throw new ApiError("VALIDATION", code.error.issues[0].message, { code: code.error.issues[0].message });

  const res = await verifyOtp(phone.data, code.data);
  if (!res.ok) throw new ApiError("VALIDATION", res.error, { code: res.error });

  const account = await findOrCreateAccount(phone.data);
  const { token, expiresAt } = await issuePatientToken(account.id, { client: "mobile-app" });
  const registered = await db.patient.count({ where: { accountId: account.id, registrationComplete: true, deletedAt: null } });
  return json({ token, expiresAt, needsRegistration: registered === 0 });
});
