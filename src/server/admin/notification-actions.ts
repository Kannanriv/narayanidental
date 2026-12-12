"use server";

import { revalidatePath } from "next/cache";
import type { NotificationChannel } from "@prisma/client";
import { db } from "@/lib/db";
import { str } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { sendNotification } from "@/server/notify";
import { fail, ok } from "./common";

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
