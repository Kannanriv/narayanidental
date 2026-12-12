import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { addDays, istToUtc } from "@/lib/time";
import { eachDay, previousRange } from "./ranges";
import { METHOD_LABELS } from "./billing";

type Range = { from: string; to: string };

const bounds = (r: Range) => ({ start: istToUtc(r.from), end: istToUtc(addDays(r.to, 1)) });
/** Timestamp literal for raw SQL: columns are UTC "timestamp without time zone", so avoid session-timezone casts. */
const ts = (d: Date) => d.toISOString().replace("Z", "");
const n = (v: bigint | number | null | undefined) => Number(v ?? 0);

/** Money actually received: successful payments net of refunds, attributed to the day they were paid (IST). */
async function revenueByDay(r: Range) {
  const { start, end } = bounds(r);
  const rows = await db.$queryRaw<{ day: string; net: bigint; count: bigint }[]>`
    SELECT to_char(date_trunc('day', "paidAt" + interval '5 hours 30 minutes'), 'YYYY-MM-DD') AS day,
           COALESCE(SUM("amount" - "refundedAmount"), 0)::bigint AS net,
           COUNT(*)::bigint AS count
    FROM "Payment"
    WHERE "status" IN ('SUCCESS', 'PARTIALLY_REFUNDED', 'REFUNDED') AND "paidAt" >= ${ts(start)}::timestamp AND "paidAt" < ${ts(end)}::timestamp
    GROUP BY 1 ORDER BY 1`;
  const map = new Map(rows.map((x) => [x.day, { net: n(x.net), count: n(x.count) }]));
  return eachDay(r.from, r.to).map((day) => ({ day, net: map.get(day)?.net ?? 0, count: map.get(day)?.count ?? 0 }));
}

async function collectedTotal(r: Range) {
  const { start, end } = bounds(r);
  const agg = await db.payment.aggregate({
    where: { status: { in: ["SUCCESS", "PARTIALLY_REFUNDED", "REFUNDED"] }, paidAt: { gte: start, lt: end } },
    _sum: { amount: true, refundedAmount: true },
    _count: { _all: true },
  });
  return { net: (agg._sum.amount ?? 0) - (agg._sum.refundedAmount ?? 0), count: agg._count._all };
}

/** Billed value by service (pre-tax line amounts on non-cancelled invoices issued in range). Top 8 + Other. */
async function revenueByService(r: Range) {
  const { start, end } = bounds(r);
  const rows = await db.invoiceItem.groupBy({
    by: ["serviceId"],
    where: { invoice: { issuedAt: { gte: start, lt: end }, status: { notIn: ["CANCELLED", "DRAFT"] } } },
    _sum: { amount: true },
    _count: { _all: true },
  });
  const ids = rows.map((x) => x.serviceId).filter((x): x is string => !!x);
  const services = await db.service.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  const name = new Map(services.map((s) => [s.id, s.name]));
  const all = rows
    .map((x) => ({ label: x.serviceId ? (name.get(x.serviceId) ?? "Removed service") : "Custom items", value: x._sum.amount ?? 0, count: x._count._all }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value);
  if (all.length <= 8) return all;
  const rest = all.slice(8);
  return [...all.slice(0, 8), { label: `Other (${rest.length})`, value: rest.reduce((s, x) => s + x.value, 0), count: rest.reduce((s, x) => s + x.count, 0) }];
}

/** Billed value by the doctor on the invoice's appointment. */
async function revenueByDoctor(r: Range) {
  const { start, end } = bounds(r);
  const rows = await db.$queryRaw<{ doctorId: string | null; total: bigint; count: bigint }[]>`
    SELECT a."doctorId" AS "doctorId", COALESCE(SUM(i."total"), 0)::bigint AS total, COUNT(*)::bigint AS count
    FROM "Invoice" i LEFT JOIN "Appointment" a ON a."id" = i."appointmentId"
    WHERE i."issuedAt" >= ${ts(start)}::timestamp AND i."issuedAt" < ${ts(end)}::timestamp AND i."status" NOT IN ('CANCELLED', 'DRAFT')
    GROUP BY 1`;
  const doctors = await db.doctor.findMany({ select: { id: true, title: true, user: { select: { name: true } } } });
  const name = new Map(doctors.map((d) => [d.id, d.user.name.startsWith("Dr") ? d.user.name : `${d.title} ${d.user.name}`]));
  return rows
    .map((x) => ({ label: x.doctorId ? (name.get(x.doctorId) ?? "Former doctor") : "No doctor linked", value: n(x.total), count: n(x.count) }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value);
}

async function methodSplit(r: Range) {
  const { start, end } = bounds(r);
  const rows = await db.payment.groupBy({
    by: ["method"],
    where: { status: { in: ["SUCCESS", "PARTIALLY_REFUNDED", "REFUNDED"] }, paidAt: { gte: start, lt: end } },
    _sum: { amount: true, refundedAmount: true },
    _count: { _all: true },
  });
  return rows
    .map((x) => ({ label: METHOD_LABELS[x.method], value: (x._sum.amount ?? 0) - (x._sum.refundedAmount ?? 0), count: x._count._all }))
    .filter((x) => x.value > 0)
    .sort((a, b) => b.value - a.value);
}

const STATUS_ORDER = ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED", "NO_SHOW", "CANCELLED"] as const;
const STATUS_LABEL: Record<string, string> = {
  REQUESTED: "Requested",
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  IN_PROGRESS: "In chair",
  COMPLETED: "Completed",
  NO_SHOW: "No-show",
  CANCELLED: "Cancelled",
};

async function appointmentsByStatus(r: Range) {
  const { start, end } = bounds(r);
  const rows = await db.appointment.groupBy({ by: ["status"], where: { startAt: { gte: start, lt: end } }, _count: { _all: true } });
  const map = new Map(rows.map((x) => [x.status, x._count._all]));
  return STATUS_ORDER.map((s) => ({ key: s, label: STATUS_LABEL[s], value: map.get(s) ?? 0 }));
}

/**
 * Patients seen per bucket, split by whether this bucket holds their first-ever (kept) appointment.
 * Also returns the no-show rate per bucket: no-shows / (completed + no-shows + checked-in + in chair) for past slots.
 */
async function patientFlow(r: Range, unit: "day" | "week") {
  const { start, end } = bounds(r);
  const u = Prisma.raw(`'${unit}'`);
  const rows = await db.$queryRaw<{ bucket: string; new_count: bigint; returning_count: bigint }[]>`
    WITH firsts AS (
      SELECT "patientId", MIN("startAt") AS first_at FROM "Appointment"
      WHERE "status" NOT IN ('CANCELLED', 'NO_SHOW') GROUP BY "patientId"
    )
    SELECT to_char(date_trunc(${u}, a."startAt" + interval '5 hours 30 minutes'), 'YYYY-MM-DD') AS bucket,
      COUNT(DISTINCT a."patientId") FILTER (
        WHERE date_trunc(${u}, f.first_at + interval '5 hours 30 minutes') = date_trunc(${u}, a."startAt" + interval '5 hours 30 minutes')
      )::bigint AS new_count,
      COUNT(DISTINCT a."patientId") FILTER (
        WHERE date_trunc(${u}, f.first_at + interval '5 hours 30 minutes') < date_trunc(${u}, a."startAt" + interval '5 hours 30 minutes')
      )::bigint AS returning_count
    FROM "Appointment" a JOIN firsts f ON f."patientId" = a."patientId"
    WHERE a."status" NOT IN ('CANCELLED', 'NO_SHOW') AND a."startAt" >= ${ts(start)}::timestamp AND a."startAt" < ${ts(end)}::timestamp
    GROUP BY 1 ORDER BY 1`;

  const noShow = await db.$queryRaw<{ bucket: string; no_show: bigint; attended: bigint }[]>`
    SELECT to_char(date_trunc(${u}, "startAt" + interval '5 hours 30 minutes'), 'YYYY-MM-DD') AS bucket,
      COUNT(*) FILTER (WHERE "status" = 'NO_SHOW')::bigint AS no_show,
      COUNT(*) FILTER (WHERE "status" IN ('COMPLETED', 'CHECKED_IN', 'IN_PROGRESS'))::bigint AS attended
    FROM "Appointment"
    WHERE "startAt" >= ${ts(start)}::timestamp AND "startAt" < ${ts(end)}::timestamp AND "startAt" < (now() AT TIME ZONE 'UTC')
    GROUP BY 1 ORDER BY 1`;

  const totals = await db.$queryRaw<{ new_count: bigint; returning_count: bigint }[]>`
    WITH firsts AS (
      SELECT "patientId", MIN("startAt") AS first_at FROM "Appointment"
      WHERE "status" NOT IN ('CANCELLED', 'NO_SHOW') GROUP BY "patientId"
    )
    SELECT COUNT(DISTINCT a."patientId") FILTER (WHERE f.first_at >= ${ts(start)}::timestamp)::bigint AS new_count,
           COUNT(DISTINCT a."patientId") FILTER (WHERE f.first_at < ${ts(start)}::timestamp)::bigint AS returning_count
    FROM "Appointment" a JOIN firsts f ON f."patientId" = a."patientId"
    WHERE a."status" NOT IN ('CANCELLED', 'NO_SHOW') AND a."startAt" >= ${ts(start)}::timestamp AND a."startAt" < ${ts(end)}::timestamp`;

  // Fill every bucket so the axis is continuous.
  const buckets = unit === "day" ? eachDay(r.from, r.to) : weekStarts(r.from, r.to);
  const flow = new Map(rows.map((x) => [x.bucket, x]));
  const ns = new Map(noShow.map((x) => [x.bucket, x]));
  return {
    flow: buckets.map((b) => ({ bucket: b, newPatients: n(flow.get(b)?.new_count), returning: n(flow.get(b)?.returning_count) })),
    noShow: buckets.map((b) => {
      const x = ns.get(b);
      const noShowCount = n(x?.no_show);
      const base = noShowCount + n(x?.attended);
      return { bucket: b, rate: base ? noShowCount / base : null, noShow: noShowCount, base };
    }),
    totals: { newPatients: n(totals[0]?.new_count), returning: n(totals[0]?.returning_count) },
  };
}

/** Monday-start weeks (Postgres date_trunc('week')) covering the range. */
function weekStarts(from: string, to: string) {
  const [y, m, d] = from.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sun
  let cur = addDays(from, -((dow + 6) % 7));
  const out: string[] = [];
  while (cur <= to) {
    out.push(cur);
    cur = addDays(cur, 7);
  }
  return out;
}

async function billedTotal(r: Range) {
  const { start, end } = bounds(r);
  const agg = await db.invoice.aggregate({
    where: { issuedAt: { gte: start, lt: end }, status: { notIn: ["CANCELLED", "DRAFT"] } },
    _sum: { total: true },
    _count: { _all: true },
  });
  return { total: agg._sum.total ?? 0, count: agg._count._all };
}

async function outstandingNow() {
  const agg = await db.invoice.aggregate({ where: { status: { in: ["ISSUED", "PARTIALLY_PAID"] } }, _sum: { total: true, amountPaid: true }, _count: { _all: true } });
  return { amount: (agg._sum.total ?? 0) - (agg._sum.amountPaid ?? 0), count: agg._count._all };
}

export async function getReport(r: Range & { days: number }) {
  const unit = r.days > 35 ? "week" : "day";
  const prev = previousRange(r);
  const [daily, collected, prevCollected, services, doctors, methods, statuses, flow, billed, outstanding] = await Promise.all([
    revenueByDay(r),
    collectedTotal(r),
    collectedTotal(prev),
    revenueByService(r),
    revenueByDoctor(r),
    methodSplit(r),
    appointmentsByStatus(r),
    patientFlow(r, unit),
    billedTotal(r),
    outstandingNow(),
  ]);

  const totalAppointments = statuses.reduce((s, x) => s + x.value, 0);
  const noShows = statuses.find((s) => s.key === "NO_SHOW")?.value ?? 0;
  const nsBase = flow.noShow.reduce((s, x) => s + x.base, 0);
  const nsCount = flow.noShow.reduce((s, x) => s + x.noShow, 0);

  return {
    unit,
    prev,
    daily,
    services,
    doctors,
    methods,
    statuses,
    flow: flow.flow,
    noShow: flow.noShow,
    kpis: {
      collected: collected.net,
      collectedPrev: prevCollected.net,
      receipts: collected.count,
      billed: billed.total,
      invoices: billed.count,
      avgInvoice: billed.count ? Math.round(billed.total / billed.count) : 0,
      outstanding: outstanding.amount,
      outstandingCount: outstanding.count,
      appointments: totalAppointments,
      completed: statuses.find((s) => s.key === "COMPLETED")?.value ?? 0,
      noShows,
      noShowRate: nsBase ? nsCount / nsBase : null,
      newPatients: flow.totals.newPatients,
      returningPatients: flow.totals.returning,
    },
  };
}

export type Report = Awaited<ReturnType<typeof getReport>>;

/** Rows for the CSV export. */
export async function exportRows(r: Range) {
  const { start, end } = bounds(r);
  const [payments, invoices] = await Promise.all([
    db.payment.findMany({
      where: { OR: [{ paidAt: { gte: start, lt: end } }, { paidAt: null, createdAt: { gte: start, lt: end } }] },
      orderBy: [{ paidAt: "asc" }, { createdAt: "asc" }],
      include: { invoice: { select: { number: true } }, patient: { select: { patientCode: true, firstName: true, lastName: true } } },
      take: 20000,
    }),
    db.invoice.findMany({
      where: { issuedAt: { gte: start, lt: end } },
      orderBy: { issuedAt: "asc" },
      include: { patient: { select: { patientCode: true, firstName: true, lastName: true } } },
      take: 20000,
    }),
  ]);
  return { payments, invoices };
}
