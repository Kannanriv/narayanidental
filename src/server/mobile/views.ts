import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { istDateStr } from "@/lib/time";
import { ageFromDob, fullName } from "@/lib/utils";
import { can, ROLE_LABELS, type Permission } from "@/server/auth/permissions";
import type { PatientAccountWithPatients, StaffUser } from "@/server/auth/session";
import { balanceDue } from "@/server/billing/calc";
import { medicalAlerts } from "@/server/clinical/alerts";
import type { ApptRow } from "@/server/dashboard/queries";
import { STATUS_TRANSITIONS } from "@/server/dashboard/status";
import { activePatients } from "@/server/portal/context";
import { changeBlockedReason } from "@/server/portal/rules";
import { fileUrl } from "@/server/storage";

/*
 * JSON shapes for the mobile app. Every response is built here from an explicit field list, so
 * nothing is sent by accident (password hashes, internal clinical notes to patients, and so on).
 * Dates go out as ISO strings (UTC); money is integer paise; the app formats both in IST / ₹.
 */

const ALL_PERMISSIONS: Permission[] = [
  "dashboard", "patients", "appointments", "clinical", "billing", "refunds", "reports",
  "services", "staff", "cms", "enquiries", "settings", "audit", "notifications",
];

type DoctorWithUser = { id: string; title: string; color?: string; user: { name: string } };
const doctorName = (d: DoctorWithUser | null | undefined) => (d ? `${d.title} ${d.user.name.replace(/^Dr\.?\s+/i, "")}` : null);

export function staffMeView(user: StaffUser) {
  return {
    kind: "STAFF" as const,
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    roleLabel: ROLE_LABELS[user.role],
    doctorId: user.doctor?.id ?? null,
    permissions: ALL_PERMISSIONS.filter((p) => can(user.role, p)),
  };
}

export function patientLite(p: { id: string; firstName: string; lastName: string; patientCode: string; phone: string; dob: Date | null; gender: string | null }) {
  return { id: p.id, name: fullName(p), code: p.patientCode, phone: p.phone, age: ageFromDob(p.dob), gender: p.gender };
}

export function apptView(a: ApptRow) {
  return {
    id: a.id,
    code: a.code,
    startAt: a.startAt,
    endAt: a.endAt,
    status: a.status,
    next: STATUS_TRANSITIONS[a.status],
    source: a.source,
    tokenNumber: a.tokenNumber,
    reason: a.reason,
    notes: a.notes,
    checkedInAt: a.checkedInAt,
    patient: patientLite(a.patient),
    service: a.service ? { id: a.service.id, name: a.service.name, durationMins: a.service.durationMins } : null,
    doctor: a.doctor ? { id: a.doctor.id, name: doctorName(a.doctor), color: a.doctor.color } : null,
    chair: a.chair ? { id: a.chair.id, name: a.chair.name } : null,
  };
}

// ───────────────────────── staff: patient 360 ─────────────────────────

const doctorInclude = { include: { user: { select: { name: true } } } } as const;

/** Everything the phone shows on a patient's page, trimmed to what the user's role may see. */
export async function staffPatientView(user: StaffUser, id: string) {
  const patient = await db.patient.findFirst({ where: { id, deletedAt: null }, include: { medicalHistory: true } });
  if (!patient) return null;
  const clinical = can(user.role, "clinical");
  const billing = can(user.role, "billing");
  const files = can(user.role, "patients") || clinical;

  const [appointments, visits, teeth, plans, prescriptions, documents, invoices] = await Promise.all([
    db.appointment.findMany({
      where: { patientId: id },
      orderBy: { startAt: "desc" },
      take: 30,
      include: { service: { select: { id: true, name: true } }, doctor: doctorInclude },
    }),
    clinical
      ? db.visit.findMany({
          where: { patientId: id, deletedAt: null },
          orderBy: { date: "desc" },
          take: 50,
          include: { doctor: doctorInclude, toothRecords: { where: { deletedAt: null }, select: { tooth: true, condition: true } } },
        })
      : [],
    clinical ? db.toothRecord.findMany({ where: { patientId: id, deletedAt: null }, orderBy: { createdAt: "desc" } }) : [],
    clinical
      ? db.treatmentPlan.findMany({
          where: { patientId: id, deletedAt: null },
          orderBy: { createdAt: "desc" },
          include: { doctor: doctorInclude, items: { orderBy: { order: "asc" } } },
        })
      : [],
    clinical
      ? db.prescription.findMany({ where: { patientId: id, deletedAt: null }, orderBy: { createdAt: "desc" }, take: 50, include: { doctor: doctorInclude, items: true } })
      : [],
    files
      ? db.document.findMany({
          where: { patientId: id, deletedAt: null },
          orderBy: { createdAt: "desc" },
          take: 100,
          include: { file: { select: { id: true, mimeType: true, size: true } } },
        })
      : [],
    billing ? db.invoice.findMany({ where: { patientId: id }, orderBy: { issuedAt: "desc" }, take: 50 }) : [],
  ]);

  const mh = patient.medicalHistory;
  return {
    patient: {
      ...patientLite(patient),
      firstName: patient.firstName,
      lastName: patient.lastName,
      relation: patient.relation,
      dob: patient.dob ? istDateStr(patient.dob) : null,
      email: patient.email,
      bloodGroup: patient.bloodGroup,
      address: patient.address,
      city: patient.city,
      pincode: patient.pincode,
      occupation: patient.occupation,
      emergencyName: patient.emergencyName,
      emergencyPhone: patient.emergencyPhone,
      referredBy: patient.referredBy,
      notes: patient.notes,
      registrationComplete: patient.registrationComplete,
      createdAt: patient.createdAt,
    },
    alerts: medicalAlerts(mh),
    medicalHistory: mh
      ? {
          conditions: mh.conditions,
          allergies: mh.allergies,
          medications: mh.medications,
          pastDentalHistory: mh.pastDentalHistory,
          pregnant: mh.pregnant,
          smoker: mh.smoker,
          alcohol: mh.alcohol,
          bleedingDisorder: mh.bleedingDisorder,
          consentSigned: mh.consentSigned,
          consentName: mh.consentName,
          consentAt: mh.consentAt,
        }
      : null,
    balanceDue: billing ? invoices.filter((i) => i.status === "ISSUED" || i.status === "PARTIALLY_PAID").reduce((s, i) => s + balanceDue(i), 0) : null,
    appointments: appointments.map((a) => ({
      id: a.id,
      code: a.code,
      startAt: a.startAt,
      status: a.status,
      service: a.service?.name ?? null,
      doctor: doctorName(a.doctor),
    })),
    visits: visits.map((v) => ({
      id: v.id,
      date: v.date,
      appointmentId: v.appointmentId,
      chiefComplaint: v.chiefComplaint,
      diagnosis: v.diagnosis,
      treatmentDone: v.treatmentDone,
      clinicalNotes: v.clinicalNotes,
      bp: v.bp,
      pulse: v.pulse,
      nextVisitNote: v.nextVisitNote,
      followUpDate: v.followUpDate,
      doctor: doctorName(v.doctor),
      teeth: v.toothRecords,
    })),
    teeth: teeth.map((t) => ({ id: t.id, tooth: t.tooth, condition: t.condition, procedure: t.procedure, notes: t.notes, visitId: t.visitId, createdAt: t.createdAt })),
    plans: plans.map((p) => ({
      id: p.id,
      title: p.title,
      notes: p.notes,
      status: p.status,
      createdAt: p.createdAt,
      doctor: doctorName(p.doctor),
      items: p.items.map((i) => ({ id: i.id, description: i.description, tooth: i.tooth, sitting: i.sitting, cost: i.cost, status: i.status, doneAt: i.doneAt })),
    })),
    prescriptions: prescriptions.map(rxView),
    documents: documents.map((d) => ({
      id: d.id,
      type: d.type,
      title: d.title,
      sharedWithPatient: d.sharedWithPatient,
      createdAt: d.createdAt,
      url: fileUrl(d.file.id),
      mimeType: d.file.mimeType,
      size: d.file.size,
    })),
    invoices: invoices.map(invoiceSummary),
    can: { clinical, billing, editPatient: can(user.role, "patients"), appointments: can(user.role, "appointments") },
  };
}

type RxRow = Prisma.PrescriptionGetPayload<{ include: { doctor: typeof doctorInclude; items: true } }>;

export function rxView(rx: RxRow) {
  return {
    id: rx.id,
    code: rx.code,
    createdAt: rx.createdAt,
    advice: rx.advice,
    doctor: doctorName(rx.doctor),
    items: rx.items.map((i) => ({ medicine: i.medicine, dosage: i.dosage, duration: i.duration, instructions: i.instructions })),
    printUrl: `/print/prescription/${rx.id}`,
  };
}

export function invoiceSummary(i: { id: string; number: string; status: string; total: number; amountPaid: number; issuedAt: Date; dueDate: Date | null; isAdvance?: boolean }) {
  return { id: i.id, number: i.number, status: i.status, total: i.total, amountPaid: i.amountPaid, due: balanceDue(i), issuedAt: i.issuedAt, dueDate: i.dueDate };
}

type InvoiceFull = Prisma.InvoiceGetPayload<{ include: { items: true; payments: true; patient: true } }>;

export function invoiceDetail(inv: InvoiceFull, opts: { staff: boolean }) {
  const payments = opts.staff ? inv.payments : inv.payments.filter((p) => ["SUCCESS", "REFUNDED", "PARTIALLY_REFUNDED"].includes(p.status));
  return {
    ...invoiceSummary(inv),
    subtotal: inv.subtotal,
    discount: inv.discount,
    tax: inv.tax,
    notes: inv.notes,
    patient: { id: inv.patient.id, name: fullName(inv.patient), code: inv.patient.patientCode, ...(opts.staff ? { phone: inv.patient.phone } : {}) },
    items: inv.items.map((i) => ({ id: i.id, description: i.description, quantity: i.quantity, unitPrice: i.unitPrice, gstPercent: i.gstPercent, amount: i.amount })),
    payments: payments.map((p) => ({
      id: p.id,
      receiptNo: p.receiptNo,
      amount: p.amount,
      method: p.method,
      status: p.status,
      reference: opts.staff ? p.reference : null,
      refundedAmount: p.refundedAmount,
      paidAt: p.paidAt,
      createdAt: p.createdAt,
    })),
    printUrl: `/print/invoice/${inv.id}`,
  };
}

// ───────────────────────── patient side ─────────────────────────

export function patientMeView(account: PatientAccountWithPatients) {
  const patients = activePatients(account);
  return {
    kind: "PATIENT" as const,
    accountId: account.id,
    phone: account.phone,
    email: account.email,
    smsOptIn: account.smsOptIn,
    whatsappOptIn: account.whatsappOptIn,
    needsRegistration: !patients.some((p) => p.registrationComplete),
    patients: patients.map((p) => ({
      id: p.id,
      name: fullName(p),
      firstName: p.firstName,
      lastName: p.lastName,
      relation: p.relation,
      code: p.patientCode,
      age: ageFromDob(p.dob),
      dob: p.dob ? istDateStr(p.dob) : null,
      gender: p.gender,
      email: p.email,
      bloodGroup: p.bloodGroup,
      address: p.address,
      city: p.city,
      pincode: p.pincode,
      occupation: p.occupation,
      emergencyName: p.emergencyName,
      emergencyPhone: p.emergencyPhone,
      referredBy: p.referredBy,
      registrationComplete: p.registrationComplete,
      medicalHistory: p.medicalHistory
        ? {
            conditions: p.medicalHistory.conditions,
            allergies: p.medicalHistory.allergies,
            medications: p.medicalHistory.medications,
            pastDentalHistory: p.medicalHistory.pastDentalHistory,
            pregnant: p.medicalHistory.pregnant,
            smoker: p.medicalHistory.smoker,
            alcohol: p.medicalHistory.alcohol,
            bleedingDisorder: p.medicalHistory.bleedingDisorder,
          }
        : null,
    })),
  };
}

type PatientApptRow = Prisma.AppointmentGetPayload<{ include: { service: { select: { name: true } }; doctor: typeof doctorInclude } }>;

export function patientApptView(a: PatientApptRow, now = Date.now()) {
  const blocked = changeBlockedReason(a, now);
  return {
    id: a.id,
    code: a.code,
    startAt: a.startAt,
    endAt: a.endAt,
    status: a.status,
    reason: a.reason,
    tokenNumber: a.tokenNumber,
    service: a.service?.name ?? null,
    serviceId: a.serviceId,
    doctor: doctorName(a.doctor),
    doctorId: a.doctorId,
    canChange: !blocked && !!a.serviceId,
    changeBlockedReason: blocked,
  };
}
