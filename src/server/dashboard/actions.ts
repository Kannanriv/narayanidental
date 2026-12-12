"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AppointmentSource, AppointmentStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { istDateStr, isValidDateStr } from "@/lib/time";
import { ageFromDob, fullName, normalizePhone, optStr, str } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { audit } from "@/server/audit";
import { requireStaff } from "@/server/auth/session";
import {
  BookingError,
  allocateAppointment,
  bookAppointment,
  getAvailableSlots,
  rescheduleAppointment,
  setAppointmentStatus,
} from "@/server/appointments/service";
import { notifyPatient } from "@/server/notify";
import { createPatient, findOrCreateAccount, searchPatients } from "@/server/patients/service";
import { siteUrl } from "@/server/settings";
import { canTransition, isAppointmentStatus, STATUS_ACTION_LABEL } from "./status";

function refresh(id?: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/appointments");
  revalidatePath("/admin/queue");
  if (id) revalidatePath(`/admin/appointments/${id}`);
}

const PAST_TENSE: Partial<Record<AppointmentStatus, string>> = {
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  IN_PROGRESS: "Treatment started",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  NO_SHOW: "Marked as no-show",
};

/** Core status change: validates the transition, notifies and audits. */
async function changeStatus(id: string, to: AppointmentStatus, cancelReason?: string | null): Promise<ActionState> {
  const user = await requireStaff("appointments");
  const appt = await db.appointment.findUnique({ where: { id }, select: { id: true, status: true, doctorId: true } });
  if (!appt) return { ok: false, error: "This appointment no longer exists." };
  if (!canTransition(appt.status, to))
    return { ok: false, error: `Can't ${STATUS_ACTION_LABEL[to].toLowerCase()} an appointment that is ${appt.status.toLowerCase().replace("_", " ")}. Refresh to see the latest status.` };
  if (to === "CANCELLED" && !cancelReason) return { ok: false, error: "Add a reason for cancelling.", fields: { cancelReason: "Required" } };
  if (to === "IN_PROGRESS" && !appt.doctorId) return { ok: false, error: "Allocate a doctor before starting treatment." };

  const updated = await setAppointmentStatus(id, to, { cancelReason: cancelReason ?? undefined });
  if (to === "COMPLETED") {
    const patient = await db.patient.findUnique({ where: { id: updated.patientId }, include: { account: true } });
    if (patient) await notifyPatient(patient, "REVIEW_REQUEST", { name: patient.firstName, link: `${siteUrl()}/portal/review` });
  }
  await audit({ user, action: "appointment.status", entity: "Appointment", entityId: id, details: { from: appt.status, to, ...(cancelReason ? { cancelReason } : {}) } });
  refresh(id);
  const token = to === "CHECKED_IN" && updated.tokenNumber ? ` Token ${updated.tokenNumber}.` : "";
  return { ok: true, message: `${PAST_TENSE[to] ?? "Updated"}.${token}` };
}

/** Form action with state (detail page, queue). Fields: appointmentId, status, cancelReason? */
export async function updateAppointmentStatusAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const status = str(form, "status");
  if (!isAppointmentStatus(status)) return { ok: false, error: "Unknown status." };
  return changeStatus(str(form, "appointmentId"), status, optStr(form, "cancelReason"));
}

/** Plain form action for one-click buttons (banner Confirm, queue move-along). */
export async function quickStatusAction(form: FormData): Promise<void> {
  const status = str(form, "status");
  if (!isAppointmentStatus(status) || status === "CANCELLED") return;
  await changeStatus(str(form, "appointmentId"), status);
}

export async function allocateAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("appointments");
  const id = str(form, "appointmentId");
  const appt = await db.appointment.findUnique({ where: { id }, select: { id: true, status: true, doctorId: true, chairId: true } });
  if (!appt) return { ok: false, error: "This appointment no longer exists." };
  if (["COMPLETED", "CANCELLED", "NO_SHOW"].includes(appt.status)) return { ok: false, error: "Closed appointments can't be reallocated." };
  const doctorId = optStr(form, "doctorId");
  const chairId = optStr(form, "chairId");
  const [doc, chair] = await Promise.all([
    doctorId ? db.doctor.findUnique({ where: { id: doctorId }, select: { id: true } }) : null,
    chairId ? db.chair.findFirst({ where: { id: chairId, active: true }, select: { id: true } }) : null,
  ]);
  if (doctorId && !doc) return { ok: false, error: "Choose a valid doctor." };
  if (chairId && !chair) return { ok: false, error: "Choose a valid chair." };
  try {
    await allocateAppointment(id, { doctorId, chairId });
  } catch (e) {
    if (e instanceof BookingError) return { ok: false, error: e.message };
    throw e;
  }
  await audit({ user, action: "appointment.allocate", entity: "Appointment", entityId: id, details: { doctorId, chairId, from: { doctorId: appt.doctorId, chairId: appt.chairId } } });
  refresh(id);
  return { ok: true, message: "Allocation saved." };
}

export async function rescheduleAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("appointments");
  const id = str(form, "appointmentId");
  const startIso = str(form, "startAt");
  const start = new Date(startIso);
  if (!startIso || Number.isNaN(start.getTime())) return { ok: false, error: "Pick a new time slot." };
  const appt = await db.appointment.findUnique({ where: { id }, select: { id: true, status: true, startAt: true, serviceId: true } });
  if (!appt) return { ok: false, error: "This appointment no longer exists." };
  if (["COMPLETED", "CANCELLED", "NO_SHOW", "IN_PROGRESS"].includes(appt.status)) return { ok: false, error: "This appointment can no longer be rescheduled." };
  const doctorId = optStr(form, "doctorId");
  try {
    await rescheduleAppointment(id, { startAt: start, ...(doctorId ? { doctorId } : {}), notify: form.get("notify") !== "off" });
  } catch (e) {
    if (e instanceof BookingError) return { ok: false, error: e.message };
    throw e;
  }
  await audit({ user, action: "appointment.reschedule", entity: "Appointment", entityId: id, details: { from: appt.startAt.toISOString(), to: start.toISOString(), doctorId } });
  refresh(id);
  return { ok: true, message: "Rescheduled. The patient has been notified." };
}

// ───────────────────────── booking helpers (called from client components) ─────────────────────────

export type SlotOption = { start: string; startMin: number; doctorId: string };

export async function getSlotsAction(input: { serviceId: string; doctorId: string | null; dateStr: string; walkIn?: boolean }): Promise<SlotOption[]> {
  await requireStaff("appointments");
  if (!input.serviceId || !isValidDateStr(input.dateStr)) return [];
  // Walk-ins can take a slot that started up to ~15 minutes ago.
  const now = input.walkIn ? new Date(new Date().getTime() - 45 * 60_000) : new Date();
  const slots = await getAvailableSlots({ serviceId: input.serviceId, doctorId: input.doctorId || null, dateStr: input.dateStr, now });
  return slots.map((s) => ({ start: s.start.toISOString(), startMin: s.startMin, doctorId: s.doctorId }));
}

export type PatientHit = { id: string; name: string; code: string; phone: string; meta: string };

export async function searchPatientsAction(q: string): Promise<PatientHit[]> {
  await requireStaff("patients");
  if (q.trim().length < 2) return [];
  const { items } = await searchPatients(q.slice(0, 60), 8);
  return items.map((p) => {
    const age = ageFromDob(p.dob);
    return {
      id: p.id,
      name: fullName(p),
      code: p.patientCode,
      phone: p.phone,
      meta: [age !== null ? `${age} y` : null, p.gender ? p.gender.charAt(0) + p.gender.slice(1).toLowerCase() : null].filter(Boolean).join(", "),
    };
  });
}

/** Walk-in / phone booking from the desk. */
export async function createAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("appointments");
  const source: AppointmentSource = str(form, "source") === "PHONE" ? "PHONE" : "WALK_IN";
  const serviceId = str(form, "serviceId");
  const startIso = str(form, "startAt");
  const status = str(form, "status");
  const fields: Record<string, string> = {};
  if (!serviceId) fields.serviceId = "Choose a treatment";
  if (!startIso) fields.startAt = "Pick a time slot";
  if (!["REQUESTED", "CONFIRMED", "CHECKED_IN"].includes(status)) fields.status = "Choose a status";

  let patientId = str(form, "patientId");
  const creating = !patientId;
  const firstName = str(form, "newFirstName");
  const phone = normalizePhone(str(form, "newPhone"));
  const gender = str(form, "newGender");
  const ageRaw = str(form, "newAge");
  const age = ageRaw ? Number(ageRaw) : null;
  if (creating) {
    if (!firstName) fields.newFirstName = "Enter the patient's name";
    if (!phone) fields.newPhone = "Enter a valid 10-digit mobile number";
    if (age !== null && (!Number.isInteger(age) || age < 0 || age > 120)) fields.newAge = "Enter age in years";
  }
  if (Object.keys(fields).length) return { ok: false, error: "Fill in the highlighted fields.", fields };

  if (creating) {
    const account = await findOrCreateAccount(phone!);
    const hasSelf = await db.patient.count({ where: { accountId: account.id, relation: "Self", deletedAt: null } });
    const [first, ...rest] = firstName.split(/\s+/);
    const p = await createPatient({
      accountId: account.id,
      relation: hasSelf ? "Other" : "Self",
      firstName: first,
      lastName: rest.join(" "),
      phone: phone!,
      gender: gender === "MALE" || gender === "FEMALE" || gender === "OTHER" ? gender : null,
      dob: age !== null ? new Date(Date.UTC(Number(istDateStr().slice(0, 4)) - age, 6, 1)) : null,
      registrationComplete: false,
    });
    patientId = p.id;
    await audit({ user, action: "patient.create", entity: "Patient", entityId: p.id, details: { source: "quick-create" } });
  } else if (!(await db.patient.findFirst({ where: { id: patientId, deletedAt: null }, select: { id: true } }))) {
    return { ok: false, error: "That patient record no longer exists. Search again." };
  }

  const chairId = optStr(form, "chairId");
  let appt;
  try {
    appt = await bookAppointment({
      patientId,
      serviceId,
      doctorId: optStr(form, "doctorId"),
      startAt: new Date(startIso),
      source,
      reason: optStr(form, "reason"),
      status: status === "REQUESTED" ? "REQUESTED" : "CONFIRMED",
      chairId: chairId && (await db.chair.findFirst({ where: { id: chairId, active: true }, select: { id: true } })) ? chairId : null,
      notify: source === "PHONE",
    });
  } catch (e) {
    if (e instanceof BookingError) return { ok: false, error: e.message, fields: { startAt: "Pick another slot" } };
    throw e;
  }
  const notes = optStr(form, "notes");
  if (notes) await db.appointment.update({ where: { id: appt.id }, data: { notes: notes.slice(0, 2000) } });
  if (status === "CHECKED_IN") await setAppointmentStatus(appt.id, "CHECKED_IN");
  await audit({ user, action: "appointment.create", entity: "Appointment", entityId: appt.id, details: { source, status } });
  refresh(appt.id);
  redirect(`/admin/appointments/${appt.id}?created=1`);
}

export async function saveAppointmentNotesAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("appointments");
  const id = str(form, "appointmentId");
  const notes = optStr(form, "notes");
  const appt = await db.appointment.findUnique({ where: { id }, select: { id: true } });
  if (!appt) return { ok: false, error: "This appointment no longer exists." };
  await db.appointment.update({ where: { id }, data: { notes: notes?.slice(0, 2000) ?? null } });
  await audit({ user, action: "appointment.notes", entity: "Appointment", entityId: id });
  refresh(id);
  return { ok: true, message: "Notes saved." };
}
