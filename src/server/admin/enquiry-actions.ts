"use server";

import { revalidatePath } from "next/cache";
import type { EnquiryStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { normalizePhone, str } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { audit } from "@/server/audit";
import { createPatient } from "@/server/patients/service";
import { fail, ok } from "./common";

const STATUSES: EnquiryStatus[] = ["NEW", "CONTACTED", "CONVERTED", "CLOSED"];

function refresh(id: string) {
  revalidatePath("/admin/enquiries");
  revalidatePath(`/admin/enquiries?id=${id}`);
}

export async function updateEnquiryAction(id: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("enquiries");
  const status = str(form, "status") as EnquiryStatus;
  if (!STATUSES.includes(status)) return fail("Choose a status.", { status: "Choose a status" });
  const notes = str(form, "notes").slice(0, 4000) || null;
  await db.enquiry.update({ where: { id }, data: { status, notes } });
  await audit({ user, action: "enquiry.update", entity: "Enquiry", entityId: id, details: { status } });
  refresh(id);
  return ok("Enquiry updated");
}

export async function setEnquiryStatusAction(id: string, status: EnquiryStatus): Promise<ActionState> {
  const user = await requireStaff("enquiries");
  if (!STATUSES.includes(status)) return fail("Unknown status.");
  await db.enquiry.update({ where: { id }, data: { status } });
  await audit({ user, action: "enquiry.update", entity: "Enquiry", entityId: id, details: { status } });
  refresh(id);
  return ok(status === "CONTACTED" ? "Marked as contacted" : status === "CLOSED" ? "Enquiry closed" : "Status updated");
}

/** Creates a patient record from the enquiry (or links an existing one with the same phone and first name). */
export async function convertEnquiryAction(id: string): Promise<ActionState> {
  const user = await requireStaff("enquiries");
  const e = await db.enquiry.findUnique({ where: { id } });
  if (!e) return fail("Enquiry not found.");
  const phone = normalizePhone(e.phone);
  if (!phone) return fail("The enquiry's phone number isn't a valid Indian mobile, so a patient can't be created. Add the patient from Patients instead.");
  const [firstName, ...rest] = e.name.trim().split(/\s+/);

  const existing = await db.patient.findFirst({
    where: { phone, firstName: { equals: firstName, mode: "insensitive" }, deletedAt: null },
    select: { id: true, patientCode: true },
  });
  const patient =
    existing ??
    (await createPatient({
      firstName: firstName || "Patient",
      lastName: rest.join(" "),
      phone,
      email: e.email,
      referredBy: e.source === "contact-form" ? "Website enquiry" : e.source,
      notes: e.subject ? `Enquiry: ${e.subject}` : null,
    }));
  const line = `${existing ? "Linked to existing" : "Converted to"} patient ${patient.patientCode}.`;
  await db.enquiry.update({ where: { id }, data: { status: "CONVERTED", notes: [e.notes, line].filter(Boolean).join("\n") } });
  await audit({ user, action: "enquiry.convert", entity: "Enquiry", entityId: id, details: { patientId: patient.id, existing: Boolean(existing) } });
  refresh(id);
  revalidatePath("/admin/patients");
  return ok(existing ? `Linked to existing patient ${patient.patientCode}` : `Patient ${patient.patientCode} created`);
}
