import "server-only";
import type { InvoiceStatus, PaymentMethod, PaymentStatus, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { addDays, isValidDateStr, istToUtc } from "@/lib/time";
import { fullName } from "@/lib/utils";
import { paiseToRupeeInput } from "./money";

export const INVOICE_TABS = [
  { key: "due", label: "Due", statuses: ["ISSUED"] as InvoiceStatus[] },
  { key: "part", label: "Part paid", statuses: ["PARTIALLY_PAID"] as InvoiceStatus[] },
  { key: "paid", label: "Paid", statuses: ["PAID"] as InvoiceStatus[] },
  { key: "cancelled", label: "Cancelled", statuses: ["CANCELLED", "REFUNDED"] as InvoiceStatus[] },
  { key: "all", label: "All", statuses: [] as InvoiceStatus[] },
] as const;

export type InvoiceTab = (typeof INVOICE_TABS)[number]["key"];

/** IST date strings → UTC [gte, lt) filter; ignores invalid input. */
export function istRangeFilter(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
  const f: Prisma.DateTimeFilter = {};
  if (from && isValidDateStr(from)) f.gte = istToUtc(from);
  if (to && isValidDateStr(to)) f.lt = istToUtc(addDays(to, 1));
  return f.gte || f.lt ? f : undefined;
}

export async function listInvoices(opts: { tab: InvoiceTab; q: string; from?: string; to?: string; page: number; pageSize: number }) {
  const tab = INVOICE_TABS.find((t) => t.key === opts.tab) ?? INVOICE_TABS[0];
  const term = opts.q.trim();
  const base: Prisma.InvoiceWhereInput = {
    ...(istRangeFilter(opts.from, opts.to) ? { issuedAt: istRangeFilter(opts.from, opts.to) } : {}),
    ...(term
      ? {
          OR: [
            { number: { contains: term, mode: "insensitive" } },
            { patient: { firstName: { contains: term, mode: "insensitive" } } },
            { patient: { lastName: { contains: term, mode: "insensitive" } } },
            { patient: { patientCode: { contains: term, mode: "insensitive" } } },
            ...(term.replace(/\D/g, "").length >= 4 ? [{ patient: { phone: { contains: term.replace(/\D/g, "") } } }] : []),
          ],
        }
      : {}),
  };
  const where: Prisma.InvoiceWhereInput = { ...base, ...(tab.statuses.length ? { status: { in: tab.statuses } } : {}) };

  const [items, total, sums, byStatus] = await Promise.all([
    db.invoice.findMany({
      where,
      orderBy: { issuedAt: "desc" },
      take: opts.pageSize,
      skip: (opts.page - 1) * opts.pageSize,
      include: { patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } }, _count: { select: { items: true } } },
    }),
    db.invoice.count({ where }),
    db.invoice.aggregate({ where, _sum: { total: true, amountPaid: true } }),
    db.invoice.groupBy({ by: ["status"], where: base, _count: { _all: true } }),
  ]);

  const counts = Object.fromEntries(
    INVOICE_TABS.map((t) => [
      t.key,
      byStatus.filter((s) => !t.statuses.length || t.statuses.includes(s.status)).reduce((n, s) => n + s._count._all, 0),
    ]),
  ) as Record<InvoiceTab, number>;

  const billed = sums._sum.total ?? 0;
  const collected = sums._sum.amountPaid ?? 0;
  // Outstanding only counts invoices that can still be paid.
  const outstandingAgg = await db.invoice.aggregate({
    where: { ...where, status: { in: ["ISSUED", "PARTIALLY_PAID"] } },
    _sum: { total: true, amountPaid: true },
  });
  const outstanding = (outstandingAgg._sum.total ?? 0) - (outstandingAgg._sum.amountPaid ?? 0);

  return {
    items: items.map((i) => ({ ...i, patientName: fullName(i.patient) })),
    total,
    counts,
    totals: { billed, collected, outstanding },
  };
}

export const MANUAL_METHODS = ["CASH", "UPI", "CARD", "BANK_TRANSFER"] as const;
export const METHOD_LABELS: Record<PaymentMethod, string> = {
  CASHFREE: "Online (Cashfree)",
  CASH: "Cash",
  UPI: "UPI",
  CARD: "Card",
  BANK_TRANSFER: "Bank transfer",
};
export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: "Pending",
  SUCCESS: "Paid",
  FAILED: "Failed",
  REFUNDED: "Refunded",
  PARTIALLY_REFUNDED: "Part refunded",
};

export async function listPayments(opts: { method?: string; status?: string; from?: string; to?: string; page: number; pageSize: number }) {
  const range = istRangeFilter(opts.from, opts.to);
  const method = opts.method && opts.method in METHOD_LABELS ? (opts.method as PaymentMethod) : undefined;
  const status = opts.status && opts.status in PAYMENT_STATUS_LABELS ? (opts.status as PaymentStatus) : undefined;
  const dateWhere: Prisma.PaymentWhereInput = range ? { OR: [{ paidAt: range }, { paidAt: null, createdAt: range }] } : {};
  const where: Prisma.PaymentWhereInput = { ...dateWhere, ...(method ? { method } : {}), ...(status ? { status } : {}) };

  // Reconciliation: money actually taken in the range, by method (independent of the status filter).
  const settledWhere: Prisma.PaymentWhereInput = {
    ...(range ? { paidAt: range } : {}),
    ...(method ? { method } : {}),
    status: { in: ["SUCCESS", "PARTIALLY_REFUNDED", "REFUNDED"] },
  };

  const [items, total, byMethod] = await Promise.all([
    db.payment.findMany({
      where,
      orderBy: [{ paidAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      take: opts.pageSize,
      skip: (opts.page - 1) * opts.pageSize,
      include: {
        patient: { select: { id: true, firstName: true, lastName: true, patientCode: true } },
        invoice: { select: { id: true, number: true } },
      },
    }),
    db.payment.count({ where }),
    db.payment.groupBy({ by: ["method"], where: settledWhere, _sum: { amount: true, refundedAmount: true }, _count: { _all: true } }),
  ]);

  const reconciliation = byMethod
    .map((m) => ({
      method: m.method,
      label: METHOD_LABELS[m.method],
      count: m._count._all,
      gross: m._sum.amount ?? 0,
      refunded: m._sum.refundedAmount ?? 0,
      net: (m._sum.amount ?? 0) - (m._sum.refundedAmount ?? 0),
    }))
    .sort((a, b) => b.net - a.net);

  const offline = reconciliation.filter((r) => r.method !== "CASHFREE").reduce((s, r) => s + r.net, 0);
  const online = reconciliation.filter((r) => r.method === "CASHFREE").reduce((s, r) => s + r.net, 0);
  const cash = reconciliation.find((r) => r.method === "CASH")?.net ?? 0;

  return {
    items: items.map((p) => ({ ...p, patientName: fullName(p.patient) })),
    total,
    reconciliation,
    summary: { offline, online, cash, net: offline + online, refunded: reconciliation.reduce((s, r) => s + r.refunded, 0) },
  };
}

export async function getInvoiceDetail(id: string) {
  return db.invoice.findUnique({
    where: { id },
    include: {
      items: { include: { service: { select: { name: true } } } },
      payments: { orderBy: { createdAt: "desc" }, include: { refunds: { orderBy: { createdAt: "desc" } } } },
      patient: { include: { account: { select: { smsOptIn: true, whatsappOptIn: true } } } },
      appointment: { select: { id: true, code: true, startAt: true } },
    },
  });
}

/** Prefill for the invoice builder. Service prices are rupees; plan-item costs are paise. Both become rupee strings for editing. */
export async function getBuilderPrefill(opts: { appointmentId?: string; patientId?: string; planItemIds?: string[] }) {
  if (opts.appointmentId) {
    const apt = await db.appointment.findUnique({
      where: { id: opts.appointmentId },
      include: { patient: true, service: true, doctor: { include: { user: { select: { name: true } } } } },
    });
    if (!apt || apt.patient.deletedAt) return null;
    return {
      patient: { id: apt.patient.id, name: fullName(apt.patient), code: apt.patient.patientCode, phone: apt.patient.phone },
      appointmentId: apt.id,
      appointmentLabel: apt.code,
      lines: apt.service
        ? [{ serviceId: apt.service.id, description: apt.service.name, quantity: 1, unitPriceRupees: String(apt.service.price), gstPercent: apt.service.gstPercent }]
        : [],
    };
  }
  if (opts.patientId) {
    const patient = await db.patient.findFirst({ where: { id: opts.patientId, deletedAt: null } });
    if (!patient) return null;
    const items = opts.planItemIds?.length
      ? await db.treatmentPlanItem.findMany({
          where: { id: { in: opts.planItemIds.slice(0, 50) }, plan: { patientId: patient.id, deletedAt: null } },
          include: { service: true },
          orderBy: [{ order: "asc" }],
        })
      : [];
    return {
      patient: { id: patient.id, name: fullName(patient), code: patient.patientCode, phone: patient.phone },
      appointmentId: null,
      appointmentLabel: null,
      lines: items.map((it) => ({
        serviceId: it.serviceId,
        description: it.tooth ? `${it.description} (tooth ${it.tooth})` : it.description,
        quantity: 1,
        unitPriceRupees: paiseToRupeeInput(it.cost), // plan item cost is paise
        gstPercent: it.service?.gstPercent ?? 0,
      })),
    };
  }
  return null;
}

export async function billableServices() {
  return db.service.findMany({
    where: { active: true },
    orderBy: [{ category: { order: "asc" } }, { order: "asc" }, { name: "asc" }],
    select: { id: true, name: true, price: true, gstPercent: true, category: { select: { name: true } } },
  });
}
