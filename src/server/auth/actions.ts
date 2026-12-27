"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { phoneSchema, otpSchema } from "@/lib/validators";
import { audit } from "@/server/audit";
import { findOrCreateAccount } from "@/server/patients/service";
import { requestOtp, verifyOtp, type OtpChannel } from "./otp";
import { safeNext } from "./redirect";
import { createPatientSession, createStaffSession, destroySession } from "./session";
import { checkStaffCredentials } from "./staff-login";

export type OtpState = { step: "phone" | "code"; phone?: string; channel?: OtpChannel; error?: string; devCode?: string; message?: string };

export async function sendOtpAction(_prev: OtpState, form: FormData): Promise<OtpState> {
  const parsed = phoneSchema.safeParse(form.get("phone") ?? "");
  if (!parsed.success) return { step: "phone", error: parsed.error.issues[0].message };
  const res = await requestOtp(parsed.data);
  if (!res.ok) return { step: "phone", phone: parsed.data, error: res.error };
  const via = res.channel === "WHATSAPP" ? " on WhatsApp" : "";
  return { step: "code", phone: parsed.data, channel: res.channel, devCode: res.devCode, message: `We sent a 6-digit code${via} to +91 ${parsed.data}` };
}

export async function verifyOtpAction(prev: OtpState, form: FormData): Promise<OtpState> {
  const phone = prev.phone;
  if (!phone) return { step: "phone", error: "Enter your mobile number first" };
  if (form.get("intent") === "resend") return sendOtpAction(prev, (() => { const f = new FormData(); f.set("phone", phone); return f; })());
  if (form.get("intent") === "change") return { step: "phone", phone };

  const code = otpSchema.safeParse(form.get("code") ?? "");
  if (!code.success) return { ...prev, error: code.error.issues[0].message };
  const res = await verifyOtp(phone, code.data);
  if (!res.ok) return { ...prev, error: res.error, devCode: prev.devCode };

  const account = await findOrCreateAccount(phone);
  await createPatientSession(account.id);
  const hasCompleteProfile = await db.patient.count({ where: { accountId: account.id, registrationComplete: true, deletedAt: null } });
  redirect(hasCompleteProfile ? safeNext(form.get("next"), "/portal") : "/portal/register");
}

export type LoginState = { error?: string } | null;

export async function staffLoginAction(_prev: LoginState, form: FormData): Promise<LoginState> {
  const res = await checkStaffCredentials(form.get("email"), form.get("password"));
  if (!res.ok) return { error: res.error };
  const { user } = res;
  await createStaffSession(user.id, user.role);
  await audit({ user, action: "auth.login", entity: "User", entityId: user.id });
  redirect(safeNext(form.get("next"), "/admin"));
}

export async function patientLogoutAction() {
  await destroySession("PATIENT");
  redirect("/");
}

export async function staffLogoutAction() {
  await destroySession("STAFF");
  redirect("/auth/staff-login");
}
