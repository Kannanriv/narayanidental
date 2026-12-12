import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { searchPatients } from "@/server/patients/service";

/** Patient header data (null when missing or soft-deleted). */
export function getPatient(id: string) {
  return db.patient.findFirst({
    where: { id, deletedAt: null },
    include: { medicalHistory: true, account: { select: { id: true, phone: true, smsOptIn: true, whatsappOptIn: true } } },
  });
}
export type PatientWithHistory = NonNullable<Awaited<ReturnType<typeof getPatient>>>;

const OPEN_INVOICE: Prisma.InvoiceWhereInput = { status: { in: ["ISSUED", "PARTIALLY_PAID"] } };

export async function patientBalance(patientId: string) {
  const agg = await db.invoice.aggregate({ where: { patientId, ...OPEN_INVOICE }, _sum: { total: true, amountPaid: true } });
  return Math.max(0, (agg._sum.total ?? 0) - (agg._sum.amountPaid ?? 0));
}

/** Patients list page: search + per-row last visit and balance. */
export async function listPatients(q: string, page: number, pageSize = 25) {
  const { items, total } = await searchPatients(q, pageSize, (page - 1) * pageSize);
  const ids = items.map((p) => p.id);
  const [visits, completed, invoices] = await Promise.all([
    db.visit.groupBy({ by: ["patientId"], where: { patientId: { in: ids }, deletedAt: null }, _max: { date: true } }),
    db.appointment.groupBy({ by: ["patientId"], where: { patientId: { in: ids }, status: "COMPLETED" }, _max: { startAt: true } }),
    db.invoice.groupBy({ by: ["patientId"], where: { patientId: { in: ids }, ...OPEN_INVOICE }, _sum: { total: true, amountPaid: true } }),
  ]);
  const last = new Map<string, Date>();
  for (const v of visits) if (v._max.date) last.set(v.patientId, v._max.date);
  for (const a of completed) {
    const d = a._max.startAt;
    const cur = last.get(a.patientId);
    if (d && (!cur || d > cur)) last.set(a.patientId, d);
  }
  const due = new Map(invoices.map((i) => [i.patientId, Math.max(0, (i._sum.total ?? 0) - (i._sum.amountPaid ?? 0))]));
  return {
    total,
    rows: items.map((p) => ({ ...p, lastVisit: last.get(p.id) ?? null, balanceDue: due.get(p.id) ?? 0 })),
  };
}

const doctorName = { include: { user: { select: { name: true } } } } as const;

export function getPatientAppointments(patientId: string, take = 20) {
  return db.appointment.findMany({
    where: { patientId },
    orderBy: { startAt: "desc" },
    take,
    include: { service: { select: { name: true } }, doctor: doctorName, chair: { select: { name: true } } },
  });
}

export function getVisits(patientId: string) {
  return db.visit.findMany({
    where: { patientId, deletedAt: null },
    orderBy: { date: "desc" },
    take: 50,
    include: {
      doctor: doctorName,
      appointment: { select: { id: true, code: true, startAt: true, service: { select: { name: true } } } },
      toothRecords: { where: { deletedAt: null }, select: { tooth: true, condition: true } },
      prescriptions: { where: { deletedAt: null }, select: { id: true, code: true } },
    },
  });
}
export type VisitRow = Awaited<ReturnType<typeof getVisits>>[number];

export function getToothRecords(patientId: string) {
  return db.toothRecord.findMany({
    where: { patientId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    include: { visit: { select: { id: true, date: true } } },
  });
}

export function getPlans(patientId: string) {
  return db.treatmentPlan.findMany({
    where: { patientId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    include: { doctor: doctorName, items: { orderBy: { order: "asc" }, include: { service: { select: { name: true } } } } },
  });
}
export type PlanWithItems = Awaited<ReturnType<typeof getPlans>>[number];

export function getPrescriptions(patientId: string) {
  return db.prescription.findMany({
    where: { patientId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { doctor: doctorName, items: true, visit: { select: { id: true, date: true } } },
  });
}

export function getDocuments(patientId: string) {
  return db.document.findMany({
    where: { patientId, deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { file: { select: { id: true, mimeType: true, size: true, originalName: true } } },
  });
}

export function getInvoices(patientId: string) {
  return db.invoice.findMany({ where: { patientId }, orderBy: { issuedAt: "desc" }, take: 50 });
}

/** Lookups for forms. */
export function getDoctorsLite() {
  return db.doctor.findMany({
    where: { user: { active: true } },
    orderBy: { order: "asc" },
    select: { id: true, title: true, color: true, user: { select: { name: true } } },
  });
}
export type DoctorLite = Awaited<ReturnType<typeof getDoctorsLite>>[number];

export function getServicesLite() {
  return db.service.findMany({
    where: { active: true },
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, name: true, price: true, durationMins: true, bookable: true },
  });
}

export function getChairs() {
  return db.chair.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true } });
}
