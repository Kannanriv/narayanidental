"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma, type PlanItemStatus, type PlanStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { istDateStr, istToUtc } from "@/lib/time";
import { bool, optStr, rupeesToPaise, str } from "@/lib/utils";
import { fieldErrors, type ActionState } from "@/lib/validators";
import { audit } from "@/server/audit";
import { requireRole, requireStaff, type StaffUser } from "@/server/auth/session";
import { nextPrescriptionCode } from "@/server/codes";
import { createPatient, findOrCreateAccount, saveMedicalHistory } from "@/server/patients/service";
import { saveUpload } from "@/server/storage";
import {
  documentSchema,
  medicalHistorySchema,
  planSchema,
  prescriptionSchema,
  staffPatientSchema,
  toothRecordSchema,
  visitSchema,
} from "./schemas";

// ───────────────────────── helpers ─────────────────────────

const patientPath = (id: string) => `/admin/patients/${id}`;

function fail(error: string, fields?: Record<string, string>): ActionState {
  return { ok: false, error, fields };
}

async function activePatient(id: string) {
  if (!id) return null;
  return db.patient.findFirst({ where: { id, deletedAt: null }, select: { id: true, firstName: true, lastName: true } });
}

/** Doctors write records as themselves; other clinical staff (admin) choose the doctor. */
function resolveDoctorId(user: StaffUser, chosen: string | null) {
  return user.doctor?.id ?? chosen ?? null;
}

function patientFormObject(form: FormData) {
  const keys = [
    "firstName", "lastName", "phone", "relation", "gender", "dob", "age", "email", "bloodGroup", "address",
    "city", "pincode", "occupation", "emergencyName", "emergencyPhone", "referredBy", "notes",
  ];
  return Object.fromEntries(keys.map((k) => [k, str(form, k)]));
}

function historyFormObject(form: FormData) {
  return {
    conditions: form.getAll("conditions").map(String).filter(Boolean),
    allergies: str(form, "allergies"),
    medications: str(form, "medications"),
    pastDentalHistory: str(form, "pastDentalHistory"),
    pregnant: bool(form, "pregnant"),
    smoker: bool(form, "smoker"),
    alcohol: bool(form, "alcohol"),
    bleedingDisorder: bool(form, "bleedingDisorder"),
    consentSigned: bool(form, "consentSigned"),
    consentName: str(form, "consentName"),
  };
}

/** Approximate DOB from an age (1 July of the birth year keeps age within ±6 months). */
function dobFrom(dob: string | null, age: number | null) {
  if (dob) return new Date(`${dob}T00:00:00.000Z`);
  if (age === null) return null;
  const year = Number(istDateStr().slice(0, 4)) - age;
  return new Date(Date.UTC(year, 6, 1));
}

function parseJsonArray(raw: string): unknown[] {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

// ───────────────────────── patients ─────────────────────────

/** Staff admission (desk). Links the patient to a portal account for the phone so they can sign in later. */
export async function createPatientAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("patients");
  const parsed = staffPatientSchema.safeParse(patientFormObject(form));
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrors(parsed.error));
  const history = medicalHistorySchema.safeParse(historyFormObject(form));
  if (!history.success) return fail("Check the medical history fields.", fieldErrors(history.error));
  const d = parsed.data;
  const h = history.data;
  if (h.consentSigned && !h.consentName) return fail("Enter the name of the person who signed the consent.", { consentName: "Required when consent is signed" });

  const account = await findOrCreateAccount(d.phone);
  const hasSelf = await db.patient.count({ where: { accountId: account.id, relation: "Self", deletedAt: null } });
  const relation = d.relation && d.relation !== "Self" ? d.relation : hasSelf ? "Other" : "Self";

  const patient = await createPatient({
    accountId: account.id,
    relation,
    firstName: d.firstName,
    lastName: d.lastName,
    phone: d.phone,
    email: d.email,
    dob: dobFrom(d.dob, d.age),
    gender: d.gender,
    address: d.address,
    city: d.city,
    pincode: d.pincode,
    bloodGroup: d.bloodGroup,
    occupation: d.occupation,
    emergencyName: d.emergencyName,
    emergencyPhone: d.emergencyPhone,
    referredBy: d.referredBy,
    notes: d.notes,
    registrationComplete: h.consentSigned && !!d.address && !!(d.dob || d.age !== null),
  });
  await saveMedicalHistory(patient.id, { ...h, consentAt: h.consentSigned ? new Date() : null });
  await audit({ user, action: "patient.create", entity: "Patient", entityId: patient.id, details: { source: "desk" } });
  revalidatePath("/admin/patients");
  redirect(patientPath(patient.id));
}

export async function updatePatientAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("patients");
  const id = str(form, "patientId");
  const existing = await activePatient(id);
  if (!existing) return fail("This patient record no longer exists.");
  const parsed = staffPatientSchema.safeParse(patientFormObject(form));
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrors(parsed.error));
  const d = parsed.data;
  const current = await db.patient.findUniqueOrThrow({ where: { id }, select: { dob: true } });
  await db.patient.update({
    where: { id },
    data: {
      firstName: d.firstName,
      lastName: d.lastName,
      phone: d.phone,
      relation: d.relation || "Self",
      email: d.email,
      dob: d.dob || d.age !== null ? dobFrom(d.dob, d.age) : current.dob,
      gender: d.gender,
      address: d.address,
      city: d.city,
      pincode: d.pincode,
      bloodGroup: d.bloodGroup,
      occupation: d.occupation,
      emergencyName: d.emergencyName,
      emergencyPhone: d.emergencyPhone,
      referredBy: d.referredBy,
      notes: d.notes,
    },
  });
  await audit({ user, action: "patient.update", entity: "Patient", entityId: id });
  revalidatePath(patientPath(id));
  return { ok: true, message: "Profile saved." };
}

export async function saveMedicalHistoryAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("patients");
  const id = str(form, "patientId");
  if (!(await activePatient(id))) return fail("This patient record no longer exists.");
  const parsed = medicalHistorySchema.safeParse(historyFormObject(form));
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrors(parsed.error));
  const h = parsed.data;
  if (h.consentSigned && !h.consentName) return fail("Enter the name of the person who signed the consent.", { consentName: "Required when consent is signed" });
  const prev = await db.medicalHistory.findUnique({ where: { patientId: id }, select: { consentSigned: true, consentAt: true } });
  await saveMedicalHistory(id, { ...h, consentAt: h.consentSigned ? (prev?.consentSigned ? prev.consentAt : new Date()) : null });
  await audit({ user, action: "patient.medical_history.update", entity: "Patient", entityId: id });
  revalidatePath(patientPath(id));
  return { ok: true, message: "Medical history saved." };
}

/** Soft delete — ADMIN only. Clinical history is kept. */
export async function deletePatientAction(form: FormData): Promise<void> {
  const user = await requireRole("ADMIN");
  const id = str(form, "patientId");
  if (!(await activePatient(id))) redirect("/admin/patients");
  await db.patient.update({ where: { id }, data: { deletedAt: new Date() } });
  await audit({ user, action: "patient.delete", entity: "Patient", entityId: id });
  revalidatePath("/admin/patients");
  redirect("/admin/patients?deleted=1");
}

// ───────────────────────── visits ─────────────────────────

export async function saveVisitAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  if (!(await activePatient(patientId))) return fail("This patient record no longer exists.");
  const parsed = visitSchema.safeParse({
    date: str(form, "date"),
    chiefComplaint: str(form, "chiefComplaint"),
    diagnosis: str(form, "diagnosis"),
    treatmentDone: str(form, "treatmentDone"),
    clinicalNotes: str(form, "clinicalNotes"),
    bp: str(form, "bp"),
    pulse: str(form, "pulse"),
    nextVisitNote: str(form, "nextVisitNote"),
    followUpDate: str(form, "followUpDate"),
    appointmentId: str(form, "appointmentId"),
    doctorId: str(form, "doctorId"),
  });
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrors(parsed.error));
  const v = parsed.data;
  if (!v.chiefComplaint && !v.diagnosis && !v.treatmentDone && !v.clinicalNotes)
    return fail("Add at least a complaint, diagnosis, treatment or note.");

  if (v.appointmentId) {
    const appt = await db.appointment.findFirst({ where: { id: v.appointmentId, patientId }, select: { id: true } });
    if (!appt) return fail("That appointment doesn't belong to this patient.");
  }

  const visitId = optStr(form, "visitId");
  const data = {
    date: v.date ? istToUtc(v.date, 12 * 60) : new Date(),
    chiefComplaint: v.chiefComplaint,
    diagnosis: v.diagnosis,
    treatmentDone: v.treatmentDone,
    clinicalNotes: v.clinicalNotes,
    bp: v.bp,
    pulse: v.pulse,
    nextVisitNote: v.nextVisitNote,
    followUpDate: v.followUpDate ? istToUtc(v.followUpDate, 12 * 60) : null,
    appointmentId: v.appointmentId,
    doctorId: resolveDoctorId(user, v.doctorId),
  };
  // Keep the visit date's time-of-day when editing on the same date or recording today.
  if (!visitId && v.date === istDateStr()) data.date = new Date();

  try {
    if (visitId) {
      const existing = await db.visit.findFirst({ where: { id: visitId, patientId, deletedAt: null }, select: { id: true, date: true } });
      if (!existing) return fail("This visit no longer exists.");
      if (v.date === istDateStr(existing.date)) data.date = existing.date;
      await db.visit.update({ where: { id: visitId }, data });
      await audit({ user, action: "visit.update", entity: "Visit", entityId: visitId, details: { patientId } });
    } else {
      const visit = await db.visit.create({ data: { ...data, patientId } });
      await audit({ user, action: "visit.create", entity: "Visit", entityId: visit.id, details: { patientId } });
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return fail("A visit is already recorded for that appointment. Edit that visit instead.", { appointmentId: "Already has a visit" });
    throw e;
  }
  revalidatePath(patientPath(patientId));
  redirect(`${patientPath(patientId)}?tab=visits&saved=visit`);
}

export async function deleteVisitAction(form: FormData): Promise<void> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  const id = str(form, "visitId");
  const visit = await db.visit.findFirst({ where: { id, patientId, deletedAt: null }, select: { id: true } });
  if (visit) {
    await db.visit.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit({ user, action: "visit.delete", entity: "Visit", entityId: id, details: { patientId } });
  }
  revalidatePath(patientPath(patientId));
}

// ───────────────────────── dental chart ─────────────────────────

export async function addToothRecordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  if (!(await activePatient(patientId))) return fail("This patient record no longer exists.");
  const parsed = toothRecordSchema.safeParse({
    tooth: str(form, "tooth"),
    condition: str(form, "condition"),
    procedure: str(form, "procedure"),
    notes: str(form, "notes"),
    visitId: str(form, "visitId"),
  });
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrors(parsed.error));
  const r = parsed.data;
  if (r.visitId && !(await db.visit.findFirst({ where: { id: r.visitId, patientId, deletedAt: null }, select: { id: true } })))
    return fail("That visit doesn't belong to this patient.");
  const rec = await db.toothRecord.create({ data: { patientId, tooth: r.tooth, condition: r.condition, procedure: r.procedure, notes: r.notes, visitId: r.visitId } });
  await audit({ user, action: "tooth.record", entity: "ToothRecord", entityId: rec.id, details: { patientId, tooth: r.tooth, condition: r.condition } });
  revalidatePath(patientPath(patientId));
  return { ok: true, message: `Tooth ${r.tooth} marked ${r.condition}.` };
}

export async function deleteToothRecordAction(form: FormData): Promise<void> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  const id = str(form, "recordId");
  const rec = await db.toothRecord.findFirst({ where: { id, patientId, deletedAt: null }, select: { id: true } });
  if (rec) {
    await db.toothRecord.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit({ user, action: "tooth.delete", entity: "ToothRecord", entityId: id, details: { patientId } });
  }
  revalidatePath(patientPath(patientId));
}

// ───────────────────────── treatment plans ─────────────────────────

export async function createPlanAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  if (!(await activePatient(patientId))) return fail("This patient record no longer exists.");
  const parsed = planSchema.safeParse({
    title: str(form, "title"),
    notes: str(form, "notes"),
    doctorId: str(form, "doctorId"),
    items: parseJsonArray(str(form, "items")),
  });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the plan.", fieldErrors(parsed.error));
  const p = parsed.data;
  const serviceIds = p.items.map((i) => i.serviceId).filter((x): x is string => !!x);
  const valid = new Set((await db.service.findMany({ where: { id: { in: serviceIds } }, select: { id: true } })).map((s) => s.id));

  const plan = await db.treatmentPlan.create({
    data: {
      patientId,
      title: p.title,
      notes: p.notes,
      doctorId: resolveDoctorId(user, p.doctorId),
      items: {
        create: p.items.map((i, idx) => ({
          serviceId: i.serviceId && valid.has(i.serviceId) ? i.serviceId : null,
          description: i.description,
          tooth: i.tooth,
          sitting: i.sitting,
          cost: rupeesToPaise(i.costRupees),
          order: idx,
        })),
      },
    },
  });
  await audit({ user, action: "plan.create", entity: "TreatmentPlan", entityId: plan.id, details: { patientId, items: p.items.length } });
  revalidatePath(patientPath(patientId));
  redirect(`${patientPath(patientId)}?tab=plans&saved=plan`);
}

const PLAN_STATUSES: PlanStatus[] = ["PROPOSED", "ACCEPTED", "IN_PROGRESS", "COMPLETED", "CANCELLED"];
const ITEM_STATUSES: PlanItemStatus[] = ["PENDING", "SCHEDULED", "DONE", "SKIPPED"];

export async function setPlanStatusAction(form: FormData): Promise<void> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  const id = str(form, "planId");
  const status = str(form, "status") as PlanStatus;
  if (!PLAN_STATUSES.includes(status)) return;
  const plan = await db.treatmentPlan.findFirst({ where: { id, patientId, deletedAt: null }, select: { id: true } });
  if (!plan) return;
  await db.treatmentPlan.update({ where: { id }, data: { status } });
  await audit({ user, action: "plan.status", entity: "TreatmentPlan", entityId: id, details: { status } });
  revalidatePath(patientPath(patientId));
}

export async function setPlanItemStatusAction(form: FormData): Promise<void> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  const id = str(form, "itemId");
  const status = str(form, "status") as PlanItemStatus;
  if (!ITEM_STATUSES.includes(status)) return;
  const item = await db.treatmentPlanItem.findFirst({
    where: { id, plan: { patientId, deletedAt: null } },
    select: { id: true, planId: true, plan: { select: { status: true } } },
  });
  if (!item) return;
  await db.treatmentPlanItem.update({ where: { id }, data: { status, doneAt: status === "DONE" ? new Date() : null } });
  // Keep the plan status in step with its items.
  const items = await db.treatmentPlanItem.findMany({ where: { planId: item.planId }, select: { status: true } });
  const active = items.filter((i) => i.status !== "SKIPPED");
  const allDone = active.length > 0 && active.every((i) => i.status === "DONE");
  const anyDone = active.some((i) => i.status === "DONE");
  let planStatus: PlanStatus | null = null;
  if (allDone) planStatus = "COMPLETED";
  else if (anyDone && ["PROPOSED", "ACCEPTED", "COMPLETED"].includes(item.plan.status)) planStatus = "IN_PROGRESS";
  if (planStatus && planStatus !== item.plan.status) await db.treatmentPlan.update({ where: { id: item.planId }, data: { status: planStatus } });
  await audit({ user, action: "plan.item.status", entity: "TreatmentPlanItem", entityId: id, details: { status, planId: item.planId } });
  revalidatePath(patientPath(patientId));
}

export async function deletePlanAction(form: FormData): Promise<void> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  const id = str(form, "planId");
  const plan = await db.treatmentPlan.findFirst({ where: { id, patientId, deletedAt: null }, select: { id: true } });
  if (plan) {
    await db.treatmentPlan.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit({ user, action: "plan.delete", entity: "TreatmentPlan", entityId: id, details: { patientId } });
  }
  revalidatePath(patientPath(patientId));
}

// ───────────────────────── prescriptions ─────────────────────────

export async function createPrescriptionAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  if (!(await activePatient(patientId))) return fail("This patient record no longer exists.");
  const rawItems = parseJsonArray(str(form, "items")).filter(
    (i) => i && typeof i === "object" && Object.values(i as Record<string, unknown>).some((v) => typeof v === "string" && v.trim()),
  );
  const parsed = prescriptionSchema.safeParse({ advice: str(form, "advice"), visitId: str(form, "visitId"), doctorId: str(form, "doctorId"), items: rawItems });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the prescription.", fieldErrors(parsed.error));
  const p = parsed.data;
  if (p.visitId && !(await db.visit.findFirst({ where: { id: p.visitId, patientId, deletedAt: null }, select: { id: true } })))
    return fail("That visit doesn't belong to this patient.");
  const rx = await db.prescription.create({
    data: {
      code: await nextPrescriptionCode(),
      patientId,
      visitId: p.visitId,
      doctorId: resolveDoctorId(user, p.doctorId),
      advice: p.advice,
      items: { create: p.items },
    },
  });
  await audit({ user, action: "prescription.create", entity: "Prescription", entityId: rx.id, details: { patientId, items: p.items.length } });
  revalidatePath(patientPath(patientId));
  redirect(`${patientPath(patientId)}?tab=prescriptions&saved=${rx.id}`);
}

export async function deletePrescriptionAction(form: FormData): Promise<void> {
  const user = await requireStaff("clinical");
  const patientId = str(form, "patientId");
  const id = str(form, "prescriptionId");
  const rx = await db.prescription.findFirst({ where: { id, patientId, deletedAt: null }, select: { id: true } });
  if (rx) {
    await db.prescription.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit({ user, action: "prescription.delete", entity: "Prescription", entityId: id, details: { patientId } });
  }
  revalidatePath(patientPath(patientId));
}

// ───────────────────────── documents ─────────────────────────

export async function uploadDocumentAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("patients");
  const patientId = str(form, "patientId");
  if (!(await activePatient(patientId))) return fail("This patient record no longer exists.");
  const parsed = documentSchema.safeParse({
    type: str(form, "type"),
    title: str(form, "title"),
    sharedWithPatient: bool(form, "sharedWithPatient"),
    visitId: str(form, "visitId"),
  });
  if (!parsed.success) return fail("Check the highlighted fields.", fieldErrors(parsed.error));
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return fail("Choose a file to upload.", { file: "Choose a file" });
  let stored;
  try {
    stored = await saveUpload(file, { public: false });
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Upload failed. Try again.", { file: "Upload failed" });
  }
  const d = parsed.data;
  const visitOk = d.visitId ? await db.visit.findFirst({ where: { id: d.visitId, patientId, deletedAt: null }, select: { id: true } }) : null;
  const doc = await db.document.create({
    data: { patientId, type: d.type, title: d.title, sharedWithPatient: d.sharedWithPatient, fileId: stored.id, visitId: visitOk?.id ?? null },
  });
  await audit({ user, action: "document.upload", entity: "Document", entityId: doc.id, details: { patientId, type: d.type } });
  revalidatePath(patientPath(patientId));
  return { ok: true, message: `${d.title} uploaded.` };
}

export async function toggleDocumentShareAction(form: FormData): Promise<void> {
  const user = await requireStaff("patients");
  const patientId = str(form, "patientId");
  const id = str(form, "documentId");
  const doc = await db.document.findFirst({ where: { id, patientId, deletedAt: null }, select: { id: true, sharedWithPatient: true } });
  if (!doc) return;
  await db.document.update({ where: { id }, data: { sharedWithPatient: !doc.sharedWithPatient } });
  await audit({ user, action: "document.share", entity: "Document", entityId: id, details: { shared: !doc.sharedWithPatient } });
  revalidatePath(patientPath(patientId));
}

export async function deleteDocumentAction(form: FormData): Promise<void> {
  const user = await requireStaff("patients");
  const patientId = str(form, "patientId");
  const id = str(form, "documentId");
  const doc = await db.document.findFirst({ where: { id, patientId, deletedAt: null }, select: { id: true } });
  if (doc) {
    await db.document.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit({ user, action: "document.delete", entity: "Document", entityId: id, details: { patientId } });
  }
  revalidatePath(patientPath(patientId));
}
