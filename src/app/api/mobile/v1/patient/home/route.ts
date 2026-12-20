import { db } from "@/lib/db";
import { ACTIVE_STATUSES } from "@/server/appointments/service";
import { balanceDue } from "@/server/billing/calc";
import { handler, json, query, requireOwnApiPatient } from "@/server/mobile/http";
import { patientApptView } from "@/server/mobile/views";
import { OPEN_INVOICE_STATUSES } from "@/server/portal/rules";
import { fullAddress, getSettings } from "@/server/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `?p=<patientId>` (defaults to the account holder) → next visit, amount due, active plans, latest prescriptions. */
export const GET = handler(async (req) => {
  const { patient } = await requireOwnApiPatient(query(req).get("p"), { registered: true });
  const pid = patient.id;
  const now = new Date();
  const [settings, next, openInvoices, plans, prescriptions, lastCompleted, lastReview] = await Promise.all([
    getSettings(),
    db.appointment.findFirst({
      where: { patientId: pid, status: { in: ACTIVE_STATUSES }, endAt: { gte: now } },
      orderBy: { startAt: "asc" },
      include: { doctor: { include: { user: { select: { name: true } } } }, service: { select: { name: true } } },
    }),
    db.invoice.findMany({ where: { patientId: pid, status: { in: [...OPEN_INVOICE_STATUSES] } }, orderBy: { issuedAt: "asc" } }),
    db.treatmentPlan.findMany({
      where: { patientId: pid, deletedAt: null, status: { in: ["ACCEPTED", "IN_PROGRESS"] } },
      include: { items: { orderBy: [{ sitting: "asc" }, { order: "asc" }] } },
      orderBy: { updatedAt: "desc" },
      take: 2,
    }),
    db.prescription.findMany({
      where: { patientId: pid, deletedAt: null },
      include: { items: { select: { medicine: true } } },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    db.appointment.findFirst({ where: { patientId: pid, status: "COMPLETED" }, orderBy: { startAt: "desc" }, select: { startAt: true, completedAt: true } }),
    db.review.findFirst({ where: { patientId: pid }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const completedAt = lastCompleted ? (lastCompleted.completedAt ?? lastCompleted.startAt) : null;
  const firstDue = openInvoices.find((i) => balanceDue(i) > 0);
  return json({
    patientId: pid,
    clinic: { name: settings.name, phone: settings.phone, whatsapp: settings.whatsapp, address: fullAddress(settings), mapUrl: settings.mapLink, hours: settings.hours },
    next: next ? patientApptView(next) : null,
    due: { amount: openInvoices.reduce((s, i) => s + balanceDue(i), 0), firstInvoiceId: firstDue?.id ?? null },
    plans: plans.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      done: p.items.filter((i) => i.status === "DONE").length,
      total: p.items.filter((i) => i.status !== "SKIPPED").length,
      nextStep: p.items.find((i) => i.status === "PENDING" || i.status === "SCHEDULED")?.description ?? null,
    })),
    prescriptions: prescriptions.map((rx) => ({ id: rx.id, code: rx.code, createdAt: rx.createdAt, medicines: rx.items.map((i) => i.medicine) })),
    askReview: !!completedAt && (!lastReview || lastReview.createdAt < completedAt),
  });
});
