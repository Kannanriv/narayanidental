"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { dateOnly, istDateStr } from "@/lib/time";
import { bool, str } from "@/lib/utils";
import { admissionSchema, fieldErrors, reviewSchema, type ActionState } from "@/lib/validators";
import { audit } from "@/server/audit";
import { requirePatient } from "@/server/auth/session";
import { BookingError, getAvailableSlots, rescheduleAppointment, setAppointmentStatus } from "@/server/appointments/service";
import { CONDITIONS, RELATIONS, createPatient, saveMedicalHistory } from "@/server/patients/service";
import { activePatients, patientActor } from "./context";
import { changeBlockedReason } from "./rules";

export type AdmissionValues = Record<string, string | string[] | boolean>;
/** ActionState plus the submitted values (so the form can be restored after a validation error). */
export type AdmissionState = (NonNullable<ActionState> & { values?: AdmissionValues; ts?: number }) | null;

const TEXT_FIELDS = [
  "firstName",
  "lastName",
  "relation",
  "dob",
  "gender",
  "email",
  "bloodGroup",
  "address",
  "city",
  "pincode",
  "occupation",
  "emergencyName",
  "emergencyPhone",
  "referredBy",
  "allergies",
  "medications",
  "pastDentalHistory",
  "consentName",
] as const;
const BOOL_FIELDS = ["pregnant", "smoker", "alcohol", "bleedingDisorder", "consent"] as const;

function readAdmission(form: FormData) {
  const values: AdmissionValues = {};
  for (const k of TEXT_FIELDS) values[k] = str(form, k);
  for (const k of BOOL_FIELDS) values[k] = bool(form, k);
  values.conditions = form
    .getAll("conditions")
    .filter((v): v is string => typeof v === "string")
    .filter((v) => (CONDITIONS as readonly string[]).includes(v));
  return values;
}

/** Ownership check: the patient must belong to the signed-in account and not be deleted. */
async function ownPatient(patientId: string) {
  const account = await requirePatient();
  const patient = activePatients(account).find((p) => p.id === patientId) ?? null;
  return { account, patient };
}

/**
 * Admission / registration form. Modes (hidden `mode` field):
 * - `self` (default): completes the account's incomplete Self stub (created by guest booking) or creates Self.
 * - `new`: adds a family member (relation chosen, not Self).
 * - `edit` with `patientId`: updates an existing patient on this account.
 */
export async function saveAdmissionAction(_prev: AdmissionState, form: FormData): Promise<AdmissionState> {
  const account = await requirePatient();
  const values = readAdmission(form);
  const mode = str(form, "mode");
  const editId = str(form, "patientId");
  const patients = activePatients(account);

  const editing = mode === "edit" ? patients.find((p) => p.id === editId) : undefined;
  if (mode === "edit" && !editing) return { error: "We couldn't find that family member on your account.", values, ts: Date.now() };

  const selfPatient = patients.find((p) => p.relation === "Self");
  const target = editing ?? (mode === "new" ? undefined : selfPatient);
  const isSelf = target ? target.relation === "Self" : mode !== "new";

  let relation = isSelf ? "Self" : String(values.relation || "");
  if (!isSelf && (!(RELATIONS as readonly string[]).includes(relation) || relation === "Self")) relation = "";

  const parsed = admissionSchema.safeParse({
    ...values,
    relation: relation || undefined,
    city: values.city || undefined,
    lastName: values.lastName || undefined,
  });
  const fields = parsed.success ? {} : fieldErrors(parsed.error);
  if (!isSelf && !relation) fields.relation = "Choose how this person is related to you";
  if (!parsed.success || Object.keys(fields).length) {
    return { error: "Some details need your attention. Check the highlighted fields.", fields, values, ts: Date.now() };
  }
  const d = parsed.data;

  const patientData = {
    relation,
    firstName: d.firstName,
    lastName: d.lastName,
    email: d.email,
    dob: dateOnly(d.dob),
    gender: d.gender,
    bloodGroup: d.bloodGroup,
    address: d.address,
    city: d.city,
    pincode: d.pincode,
    occupation: d.occupation,
    emergencyName: d.emergencyName,
    emergencyPhone: d.emergencyPhone,
    referredBy: d.referredBy,
  };

  const wasComplete = !!target?.registrationComplete;
  let patientId: string;
  if (target) {
    await db.patient.update({ where: { id: target.id }, data: { ...patientData, registrationComplete: true } });
    patientId = target.id;
  } else {
    const created = await createPatient({ ...patientData, accountId: account.id, phone: account.phone, registrationComplete: true });
    patientId = created.id;
  }

  await saveMedicalHistory(patientId, {
    conditions: d.conditions,
    allergies: d.allergies,
    medications: d.medications,
    pastDentalHistory: d.pastDentalHistory,
    pregnant: d.gender === "MALE" ? false : d.pregnant,
    smoker: d.smoker,
    alcohol: d.alcohol,
    bleedingDisorder: d.bleedingDisorder,
    consentSigned: true,
    consentName: d.consentName,
    consentAt: new Date(),
  });

  await audit({
    actor: patientActor(account),
    action: wasComplete ? "patient.update" : "patient.register",
    entity: "Patient",
    entityId: patientId,
    details: { source: "portal", relation },
  });

  revalidatePath("/portal", "layout");
  redirect(wasComplete ? `/portal/profile?p=${patientId}&saved=1` : `/portal?p=${patientId}&welcome=1`);
}

const contactSchema = admissionSchema.pick({ email: true, address: true, city: true, pincode: true, emergencyName: true, emergencyPhone: true });

/** Profile: `section=contact` (patient contact/address/emergency) or `section=notifications` (account SMS/WhatsApp opt-ins). */
export async function updateProfileAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const section = str(form, "section");
  if (section === "notifications") {
    const account = await requirePatient();
    const smsOptIn = bool(form, "smsOptIn");
    const whatsappOptIn = bool(form, "whatsappOptIn");
    await db.patientAccount.update({ where: { id: account.id }, data: { smsOptIn, whatsappOptIn } });
    await audit({ actor: patientActor(account), action: "account.preferences", entity: "PatientAccount", entityId: account.id, details: { smsOptIn, whatsappOptIn } });
    revalidatePath("/portal/profile");
    return { ok: true, message: "Notification preferences saved." };
  }

  const { account, patient } = await ownPatient(str(form, "patientId"));
  if (!patient) return { error: "We couldn't find that family member on your account." };
  const parsed = contactSchema.safeParse({
    email: str(form, "email"),
    address: str(form, "address"),
    city: str(form, "city") || undefined,
    pincode: str(form, "pincode"),
    emergencyName: str(form, "emergencyName"),
    emergencyPhone: str(form, "emergencyPhone"),
  });
  if (!parsed.success) return { error: "Some details need your attention. Check the highlighted fields.", fields: fieldErrors(parsed.error) };
  await db.patient.update({ where: { id: patient.id }, data: parsed.data });
  await audit({ actor: patientActor(account), action: "patient.contact.update", entity: "Patient", entityId: patient.id });
  revalidatePath("/portal/profile");
  return { ok: true, message: "Contact details saved." };
}

/** Loads an appointment only if it belongs to a (non-deleted) patient on the signed-in account. */
async function ownAppointment(id: string) {
  const account = await requirePatient();
  if (!id) return { account, appt: null };
  const appt = await db.appointment.findFirst({
    where: { id, patient: { accountId: account.id, deletedAt: null } },
    include: { service: true },
  });
  return { account, appt };
}

export async function cancelAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { account, appt } = await ownAppointment(str(form, "appointmentId"));
  if (!appt) return { error: "We couldn't find that appointment on your account." };
  const blocked = changeBlockedReason(appt);
  if (blocked) return { error: blocked };

  const reason = [str(form, "reason"), str(form, "details")].filter(Boolean).join(": ").slice(0, 300) || "Cancelled by patient";
  await setAppointmentStatus(appt.id, "CANCELLED", { cancelReason: reason });
  await audit({ actor: patientActor(account), action: "appointment.cancel", entity: "Appointment", entityId: appt.id, details: { source: "portal" } });
  revalidatePath("/portal", "layout");
  return { ok: true, message: "Your appointment is cancelled. We've sent you a confirmation." };
}

export async function rescheduleAppointmentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { account, appt } = await ownAppointment(str(form, "appointmentId"));
  if (!appt) return { error: "We couldn't find that appointment on your account." };
  const blocked = changeBlockedReason(appt);
  if (blocked) return { error: blocked };
  if (!appt.serviceId) return { error: "This visit needs to be moved by the clinic. Call us and we'll find a new time." };

  const startParsed = z.iso.datetime().safeParse(str(form, "startAt"));
  if (!startParsed.success) return { error: "Choose a new time." };
  const startAt = new Date(startParsed.data);

  const slots = await getAvailableSlots({ serviceId: appt.serviceId, doctorId: appt.doctorId, dateStr: istDateStr(startAt) });
  const slot = slots.find((s) => s.start.getTime() === startAt.getTime());
  if (!slot) return { error: "That time was just taken. Pick another slot." };

  try {
    await rescheduleAppointment(appt.id, { startAt: slot.start, doctorId: slot.doctorId });
  } catch (e) {
    if (e instanceof BookingError) return { error: e.message };
    throw e;
  }
  await audit({ actor: patientActor(account), action: "appointment.reschedule", entity: "Appointment", entityId: appt.id, details: { source: "portal" } });
  revalidatePath("/portal", "layout");
  redirect(`/portal/appointments?p=${appt.patientId}&rescheduled=${appt.id}`);
}

export async function submitReviewAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { account, patient } = await ownPatient(str(form, "patientId"));
  if (!patient) return { error: "We couldn't find that family member on your account." };

  const completed = await db.appointment.count({ where: { patientId: patient.id, status: "COMPLETED" } });
  if (!completed) return { error: "You can share a review after your first completed visit." };

  const pending = await db.review.count({ where: { patientId: patient.id, status: "PENDING" } });
  if (pending >= 3) return { error: "You already have reviews waiting for approval. You can write another once they're checked." };

  const parsed = reviewSchema.safeParse({
    rating: str(form, "rating") || "0",
    title: str(form, "title"),
    text: str(form, "text"),
    serviceId: str(form, "serviceId"),
  });
  if (!parsed.success) return { error: "Some details need your attention. Check the highlighted fields.", fields: fieldErrors(parsed.error) };

  const service = parsed.data.serviceId ? await db.service.findUnique({ where: { id: parsed.data.serviceId }, select: { id: true, name: true } }) : null;
  const authorName = [patient.firstName, patient.lastName ? `${patient.lastName[0].toUpperCase()}.` : ""].filter(Boolean).join(" ");

  const review = await db.review.create({
    data: {
      patientId: patient.id,
      authorName,
      authorMeta: service ? `${service.name} patient` : null,
      rating: parsed.data.rating,
      title: parsed.data.title,
      text: parsed.data.text,
      serviceId: service?.id ?? null,
      source: "PORTAL",
      status: "PENDING",
      verified: true,
    },
  });
  await audit({ actor: patientActor(account), action: "review.submit", entity: "Review", entityId: review.id });
  revalidatePath("/portal/review");
  return { ok: true, message: "Thank you. Your review will appear on our website once our team has checked it." };
}
