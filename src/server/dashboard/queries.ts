import "server-only";
import type { AppointmentStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { addDays, dateOnly, istDateStr, istDayRange, istToUtc, weekdayOf } from "@/lib/time";

export const apptInclude = {
  patient: { select: { id: true, firstName: true, lastName: true, patientCode: true, phone: true, dob: true, gender: true } },
  service: { select: { id: true, name: true, durationMins: true } },
  doctor: { select: { id: true, title: true, color: true, user: { select: { name: true } } } },
  chair: { select: { id: true, name: true } },
} satisfies Prisma.AppointmentInclude;

export type ApptRow = Prisma.AppointmentGetPayload<{ include: typeof apptInclude }>;

const VISIBLE: AppointmentStatus[] = ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "NO_SHOW"];

export type CalendarFilter = { doctorId?: string | null; status?: AppointmentStatus | null; includeCancelled?: boolean };

/** Appointments between two IST dates (inclusive start, exclusive end). */
export function getAppointmentsBetween(fromDate: string, toDateExclusive: string, f: CalendarFilter = {}) {
  return db.appointment.findMany({
    where: {
      startAt: { gte: istToUtc(fromDate), lt: istToUtc(toDateExclusive) },
      ...(f.doctorId ? { doctorId: f.doctorId === "none" ? null : f.doctorId } : {}),
      ...(f.status ? { status: f.status } : f.includeCancelled ? {} : { status: { in: VISIBLE } }),
    },
    orderBy: [{ startAt: "asc" }, { tokenNumber: "asc" }],
    include: apptInclude,
    take: 1000,
  });
}

export function getAppointmentList(fromDate: string, toDateExclusive: string, f: CalendarFilter, page: number, pageSize = 30) {
  const where: Prisma.AppointmentWhereInput = {
    startAt: { gte: istToUtc(fromDate), lt: istToUtc(toDateExclusive) },
    ...(f.doctorId ? { doctorId: f.doctorId === "none" ? null : f.doctorId } : {}),
    ...(f.status ? { status: f.status } : {}),
  };
  return Promise.all([
    db.appointment.findMany({ where, orderBy: { startAt: "asc" }, include: apptInclude, take: pageSize, skip: (page - 1) * pageSize }),
    db.appointment.count({ where }),
  ]);
}

/** Upcoming requests awaiting approval. */
export function getPendingRequests(take = 8) {
  const where: Prisma.AppointmentWhereInput = { status: "REQUESTED", endAt: { gte: new Date() } };
  return Promise.all([db.appointment.findMany({ where, orderBy: { startAt: "asc" }, take, include: apptInclude }), db.appointment.count({ where })]);
}

export function getAppointment(id: string) {
  return db.appointment.findUnique({
    where: { id },
    include: {
      ...apptInclude,
      patient: { include: { medicalHistory: true, account: { select: { smsOptIn: true, whatsappOptIn: true } } } },
      service: { select: { id: true, name: true, durationMins: true, price: true } },
      visit: { select: { id: true, deletedAt: true } },
      invoices: { select: { id: true, number: true, status: true, total: true, amountPaid: true } },
    },
  });
}

// ───────────────────────── overview ─────────────────────────

export async function getOverviewStats(opts: { billing: boolean }) {
  const today = istDateStr();
  const { start, end } = istDayRange(today);
  const monthStart = istToUtc(`${today.slice(0, 8)}01`);
  const [byStatus, newPatients, collections, pending] = await Promise.all([
    db.appointment.groupBy({ by: ["status"], where: { startAt: { gte: start, lt: end } }, _count: { _all: true } }),
    db.patient.count({ where: { createdAt: { gte: monthStart }, deletedAt: null } }),
    opts.billing
      ? db.payment.aggregate({ where: { status: { in: ["SUCCESS", "PARTIALLY_REFUNDED"] }, paidAt: { gte: start, lt: end } }, _sum: { amount: true }, _count: { _all: true } })
      : null,
    db.appointment.count({ where: { status: "REQUESTED", endAt: { gte: new Date() } } }),
  ]);
  const count = (s: AppointmentStatus) => byStatus.find((b) => b.status === s)?._count._all ?? 0;
  const total = byStatus.filter((b) => b.status !== "CANCELLED").reduce((s, b) => s + b._count._all, 0);
  return {
    today: total,
    waiting: count("CHECKED_IN"),
    inChair: count("IN_PROGRESS"),
    completed: count("COMPLETED"),
    noShow: count("NO_SHOW"),
    newPatients,
    collections: collections ? { amount: collections._sum.amount ?? 0, count: collections._count._all } : null,
    pending,
  };
}

export function getTodaySchedule() {
  const { start, end } = istDayRange(istDateStr());
  return db.appointment.findMany({
    where: { startAt: { gte: start, lt: end }, status: { not: "CANCELLED" } },
    orderBy: { startAt: "asc" },
    include: apptInclude,
    take: 80,
  });
}

/** Unpaid invoices past their due date (or older than 14 days with no due date). */
export function getOverdueInvoices(take = 6) {
  const now = new Date();
  const where: Prisma.InvoiceWhereInput = {
    status: { in: ["ISSUED", "PARTIALLY_PAID"] },
    OR: [{ dueDate: { lt: now } }, { dueDate: null, issuedAt: { lt: new Date(now.getTime() - 14 * 86_400_000) } }],
  };
  return Promise.all([
    db.invoice.findMany({
      where,
      orderBy: { issuedAt: "asc" },
      take,
      select: { id: true, number: true, total: true, amountPaid: true, issuedAt: true, dueDate: true, patient: { select: { id: true, firstName: true, lastName: true } } },
    }),
    db.invoice.count({ where }),
  ]);
}

export function getNewEnquiries(take = 4) {
  const where: Prisma.EnquiryWhereInput = { status: "NEW" };
  return Promise.all([
    db.enquiry.findMany({ where, orderBy: { createdAt: "desc" }, take, select: { id: true, name: true, subject: true, createdAt: true } }),
    db.enquiry.count({ where }),
  ]);
}

export type DayLoad = { date: string; completed: number; booked: number; missed: number };

/** Appointments per IST day from 6 days ago to 7 days ahead. */
export async function getFourteenDayLoad(): Promise<DayLoad[]> {
  const today = istDateStr();
  const from = addDays(today, -6);
  const to = addDays(today, 8);
  const rows = await db.appointment.findMany({
    where: { startAt: { gte: istToUtc(from), lt: istToUtc(to) }, status: { not: "CANCELLED" } },
    select: { startAt: true, status: true },
  });
  const days: DayLoad[] = Array.from({ length: 14 }, (_, i) => ({ date: addDays(from, i), completed: 0, booked: 0, missed: 0 }));
  const idx = new Map(days.map((d, i) => [d.date, i]));
  for (const r of rows) {
    const i = idx.get(istDateStr(r.startAt));
    if (i === undefined) continue;
    if (r.status === "COMPLETED") days[i].completed++;
    else if (r.status === "NO_SHOW") days[i].missed++;
    else days[i].booked++;
  }
  return days;
}

// ───────────────────────── queue ─────────────────────────

export async function getQueueBoard() {
  const { start, end } = istDayRange(istDateStr());
  const rows = await db.appointment.findMany({
    where: { startAt: { gte: start, lt: end }, status: { in: ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED"] } },
    orderBy: { startAt: "asc" },
    include: apptInclude,
  });
  const byToken = (a: ApptRow, b: ApptRow) => (a.tokenNumber ?? 9999) - (b.tokenNumber ?? 9999);
  return {
    arriving: rows.filter((r) => r.status === "CONFIRMED" || r.status === "REQUESTED"),
    waiting: rows.filter((r) => r.status === "CHECKED_IN").sort(byToken),
    inChair: rows.filter((r) => r.status === "IN_PROGRESS").sort(byToken),
    done: rows.filter((r) => r.status === "COMPLETED").sort((a, b) => (b.completedAt?.getTime() ?? 0) - (a.completedAt?.getTime() ?? 0)),
  };
}

/** Doctors with their working windows and leave for an IST date (calendar column shading). */
export async function getDoctorsForDay(dateStr: string) {
  const date = dateOnly(dateStr);
  const [doctors, holiday] = await Promise.all([
    db.doctor.findMany({
      where: { user: { active: true } },
      orderBy: { order: "asc" },
      select: {
        id: true,
        title: true,
        color: true,
        specialization: true,
        user: { select: { name: true } },
        schedules: { where: { weekday: weekdayOf(dateStr) }, select: { startMin: true, endMin: true } },
        leaves: { where: { fromDate: { lte: date }, toDate: { gte: date } }, select: { reason: true } },
      },
    }),
    db.holiday.findUnique({ where: { date }, select: { name: true } }),
  ]);
  return { doctors, holiday };
}
