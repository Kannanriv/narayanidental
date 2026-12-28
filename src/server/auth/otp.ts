import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { sendNotification, whatsappProvider } from "@/server/notify";

export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_MAX_PER_WINDOW = 5;
export const OTP_WINDOW_MS = 15 * 60 * 1000;
export const OTP_RESEND_GAP_MS = 30 * 1000;

export function hashOtp(phone: string, code: string) {
  return createHash("sha256").update(`${phone}:${code}:${process.env.AUTH_SECRET ?? ""}`).digest("hex");
}

export function otpMatches(phone: string, code: string, codeHash: string) {
  const a = Buffer.from(hashOtp(phone, code));
  const b = Buffer.from(codeHash);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** In development, when the code only goes to the console (not a real SMS/WhatsApp), it is shown on screen to make testing easy. */
/** Code shown on screen: in development, or on a demo server with DEMO_SHOW_OTP=1, and only while no real SMS/WhatsApp is set up. */
export const showDevOtp = () =>
  (process.env.NODE_ENV !== "production" || process.env.DEMO_SHOW_OTP === "1") &&
  (otpChannel() === "WHATSAPP" ? whatsappProvider() === "console" : (process.env.NOTIFY_PROVIDER ?? "console") === "console");

export type OtpChannel = "SMS" | "WHATSAPP";
export type RequestOtpResult = { ok: true; channel: OtpChannel; devCode?: string } | { ok: false; error: string };

/** OTP_CHANNEL=whatsapp sends login codes on WhatsApp (no DLT registration needed); anything else uses SMS. */
export const otpChannel = (): OtpChannel => (process.env.OTP_CHANNEL?.trim().toLowerCase() === "whatsapp" ? "WHATSAPP" : "SMS");

/** Sends the code on the chosen channel; if WhatsApp fails and SMS is set up, tries SMS. Returns the channel that worked. */
async function deliverOtp(phone: string, code: string): Promise<OtpChannel> {
  const first = otpChannel();
  const res = await sendNotification({ to: phone, template: "OTP", vars: { otp: code }, channel: first });
  const smsReady = process.env.NOTIFY_PROVIDER === "msg91" && Boolean(process.env.MSG91_TEMPLATE_OTP?.trim());
  if (res?.status === "FAILED" && first === "WHATSAPP" && smsReady) {
    await sendNotification({ to: phone, template: "OTP", vars: { otp: code }, channel: "SMS" });
    return "SMS";
  }
  return first;
}

export async function requestOtp(phone: string): Promise<RequestOtpResult> {
  const since = new Date(Date.now() - OTP_WINDOW_MS);
  const recent = await db.otpCode.findMany({ where: { phone, createdAt: { gte: since } }, orderBy: { createdAt: "desc" } });
  if (recent.length >= OTP_MAX_PER_WINDOW) return { ok: false, error: "Too many OTP requests. Please try again in 15 minutes." };
  if (recent[0] && Date.now() - recent[0].createdAt.getTime() < OTP_RESEND_GAP_MS)
    return { ok: false, error: "Please wait 30 seconds before requesting another OTP." };

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.otpCode.updateMany({ where: { phone, consumed: false }, data: { consumed: true } });
  await db.otpCode.create({ data: { phone, codeHash: hashOtp(phone, code), expiresAt: new Date(Date.now() + OTP_TTL_MS) } });
  const channel = await deliverOtp(phone, code);
  return { ok: true, channel, devCode: showDevOtp() ? code : undefined };
}

export async function verifyOtp(phone: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const otp = await db.otpCode.findFirst({ where: { phone, consumed: false }, orderBy: { createdAt: "desc" } });
  if (!otp || otp.expiresAt < new Date()) return { ok: false, error: "OTP expired. Please request a new one." };
  if (otp.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, error: "Too many incorrect attempts. Please request a new OTP." };
  if (!otpMatches(phone, code, otp.codeHash)) {
    await db.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
    return { ok: false, error: "Incorrect OTP. Please check and try again." };
  }
  await db.otpCode.update({ where: { id: otp.id }, data: { consumed: true } });
  return { ok: true };
}
