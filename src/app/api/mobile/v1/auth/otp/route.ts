import { phoneSchema } from "@/lib/validators";
import { requestOtp } from "@/server/auth/otp";
import { ApiError, handler, json, readJson } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Patient sign-in step 1: `{ phone }` → sends a 6-digit code. In development the code is returned as `devCode`. */
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const phone = phoneSchema.safeParse(typeof body.phone === "string" ? body.phone : "");
  if (!phone.success) throw new ApiError("VALIDATION", phone.error.issues[0].message, { phone: phone.error.issues[0].message });
  const res = await requestOtp(phone.data);
  if (!res.ok) throw new ApiError("VALIDATION", res.error, { phone: res.error });
  return json({ ok: true, phone: phone.data, channel: res.channel, ...(res.devCode ? { devCode: res.devCode } : {}) });
});
