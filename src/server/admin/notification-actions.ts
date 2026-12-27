"use server";

import { revalidatePath } from "next/cache";
import type { NotificationChannel } from "@prisma/client";
import { db } from "@/lib/db";
import { str } from "@/lib/utils";
import { phoneSchema, type ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { sendNotification } from "@/server/notify";
import { TEMPLATE_KEYS, type TemplateKey } from "@/server/notify/templates";
import { fail, ok } from "./common";

/** Made-up details for a test message, so each approved template can be checked end to end. */
const SAMPLE = {
  otp: "123456",
  name: "Test",
  code: "NDC-TEST",
  when: "Mon 5 Jan, 10:30 AM",
  doctor: "Dr. Narayani",
  amount: "Rs.500",
  invoice: "INV-TEST",
  receipt: "RCPT-TEST",
  link: "narayanidental.in",
  message: "This is a test message from Narayani Dental Clinic.",
};

/** Settings → Integrations: send one message to a number to check the SMS or WhatsApp setup. */
export async function sendTestSmsAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("settings");
  const phone = phoneSchema.safeParse(str(form, "phone"));
  const template = str(form, "template") as TemplateKey;
  const fields: Record<string, string> = {};
  if (!phone.success) fields.phone = "Enter a 10-digit Indian mobile number";
  if (!TEMPLATE_KEYS.includes(template)) fields.template = "Choose a message";
  if (!phone.success || fields.template) return fail("Check the highlighted fields.", fields);

  const channel: NotificationChannel = str(form, "channel") === "WHATSAPP" ? "WHATSAPP" : "SMS";
  const res = await sendNotification({ to: phone.data, template, vars: SAMPLE, channel });
  await audit({ user, action: "notification.test", entity: "Notification", entityId: template, details: { template, channel, status: res.status } });
  revalidatePath("/admin/notifications");
  if (res.status === "FAILED") return fail(`Not sent. ${res.error ?? "The SMS provider rejected it."}`);
  return ok(res.status === "LOGGED" ? "Written to the server log only. SMS sending is off (development mode)." : "Sent. Check the phone.");
}

export async function sendMessageAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("notifications");
  const patientId = str(form, "patientId");
  const message = str(form, "message");
  const channel = str(form, "channel");
  const fields: Record<string, string> = {};
  if (!patientId) fields.patient = "Choose a patient";
  if (message.length < 5) fields.message = "Write the message";
  if (message.length > 480) fields.message = "Keep it under 480 characters (3 SMS)";
  if (!["SMS", "WHATSAPP", "BOTH"].includes(channel)) fields.channel = "Choose how to send";
  if (Object.keys(fields).length) return fail("Check the highlighted fields.", fields);

  const patient = await db.patient.findFirst({ where: { id: patientId, deletedAt: null }, select: { id: true, phone: true } });
  if (!patient) return fail("Patient not found.", { patient: "Choose a patient" });

  const channels: NotificationChannel[] = channel === "BOTH" ? ["SMS", "WHATSAPP"] : [channel as NotificationChannel];
  const results = [];
  for (const c of channels) results.push(await sendNotification({ to: patient.phone, template: "GENERAL", vars: { message }, channel: c, patientId: patient.id }));
  // Message text can contain health details; the audit trail records only that a message was sent.
  await audit({ user, action: "notification.send", entity: "Patient", entityId: patient.id, details: { channels, length: message.length } });
  revalidatePath("/admin/notifications");
  const failed = results.filter((r) => r.status === "FAILED").length;
  if (failed === results.length) return fail("The message couldn't be sent. See the log below for the provider's error.");
  return ok(failed ? "Sent on one channel; the other failed (see the log)" : results.some((r) => r.status === "LOGGED") ? "Message logged (development mode, not actually sent)" : "Message sent");
}
