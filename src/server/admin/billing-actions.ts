"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { formatPaise, fullName, optStr, str } from "@/lib/utils";
import { isValidDateStr, istToUtc } from "@/lib/time";
import type { ActionState } from "@/lib/validators";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { audit } from "@/server/audit";
import { balanceDue } from "@/server/billing/calc";
import { createInvoice, recordManualPayment } from "@/server/billing/service";
import { notifyPatient } from "@/server/notify";
import { refundPayment } from "@/server/payments/service";
import { searchPatients } from "@/server/patients/service";
import { siteUrl } from "@/server/settings";
import { errorMessage, fail, ok } from "./common";
import { MANUAL_METHODS } from "./billing";
import { draftLinesToPaise, parseRupeesToPaise } from "./money";

export type PatientHit = { id: string; name: string; code: string; phone: string };

/** Patient lookup for pickers (billing, messages). */
export async function searchPatientsLite(q: string): Promise<PatientHit[]> {
  const user = await requireStaff();
  if (!can(user.role, "billing") && !can(user.role, "notifications") && !can(user.role, "patients")) return [];
  const term = String(q ?? "").slice(0, 60).trim();
  if (term.length < 2) return [];
  const { items } = await searchPatients(term, 8);
  return items.map((p) => ({ id: p.id, name: fullName(p), code: p.patientCode, phone: p.phone }));
}

const draftSchema = z.object({
  patientId: z.string().min(1, "Choose a patient"),
  appointmentId: z.string().nullish(),
  lines: z
    .array(
      z.object({
        serviceId: z.string().nullish(),
        description: z.string(),
        quantity: z.union([z.string(), z.number()]),
        unitPriceRupees: z.union([z.string(), z.number()]),
        gstPercent: z.union([z.string(), z.number()]),
      }),
    )
    .max(60, "An invoice can have at most 60 lines"),
  discountRupees: z.union([z.string(), z.number()]).optional(),
  notes: z.string().max(1000).optional(),
  dueDate: z.string().optional(),
});

export async function createInvoiceAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("billing");
  let raw: unknown;
  try {
    raw = JSON.parse(str(form, "payload"));
  } catch {
    return fail("The invoice couldn't be read. Reload the page and try again.");
  }
  const parsed = draftSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the invoice details.");
  const d = parsed.data;

  const patient = await db.patient.findFirst({ where: { id: d.patientId, deletedAt: null }, select: { id: true } });
  if (!patient) return fail("Choose a patient for this invoice.", { patient: "Choose a patient" });
  if (d.appointmentId) {
    const apt = await db.appointment.findFirst({ where: { id: d.appointmentId, patientId: patient.id }, select: { id: true } });
    if (!apt) return fail("The linked appointment doesn't belong to this patient.");
  }

  const conv = draftLinesToPaise(d.lines);
  if ("index" in conv) return fail(conv.error, { [`line-${conv.index}`]: conv.error });

  const discountInput = String(d.discountRupees ?? "").trim();
  const discount = discountInput ? parseRupeesToPaise(discountInput) : 0;
  if (discount === null) return fail("Enter the discount as a rupee amount, like 500.", { discount: "Enter a valid amount" });

  let dueDate: Date | null = null;
  if (d.dueDate) {
    if (!isValidDateStr(d.dueDate)) return fail("Enter a valid due date.", { dueDate: "Enter a valid date" });
    dueDate = istToUtc(d.dueDate, 23 * 60 + 59);
  }

  let invoiceId: string;
  try {
    const inv = await createInvoice({
      patientId: patient.id,
      appointmentId: d.appointmentId || null,
      lines: conv.lines,
      discount,
      notes: d.notes?.trim() || null,
      dueDate,
    });
    invoiceId = inv.id;
    await audit({ user, action: "invoice.create", entity: "Invoice", entityId: inv.id, details: { number: inv.number, total: inv.total, lines: inv.items.length } });
  } catch (e) {
    return fail(errorMessage(e, "The invoice couldn't be created. Try again."));
  }
  revalidatePath("/admin/billing");
  redirect(`/admin/billing/${invoiceId}?created=1`);
}

export async function recordPaymentAction(invoiceId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("billing");
  const method = str(form, "method");
  if (!(MANUAL_METHODS as readonly string[]).includes(method)) return fail("Choose how the patient paid.", { method: "Choose a method" });
  const amount = parseRupeesToPaise(str(form, "amount"));
  if (!amount) return fail("Enter the amount received.", { amount: "Enter an amount greater than zero" });
  const reference = optStr(form, "reference")?.slice(0, 120) ?? null;
  if ((method === "UPI" || method === "BANK_TRANSFER") && !reference)
    return fail("Add the transaction reference so this payment can be reconciled.", { reference: "Required for UPI and bank transfers" });

  const invoice = await db.invoice.findUnique({ where: { id: invoiceId }, select: { status: true } });
  if (!invoice) return fail("Invoice not found.");
  if (invoice.status === "CANCELLED" || invoice.status === "REFUNDED") return fail("This invoice is closed and can't take payments.");

  try {
    const payment = await recordManualPayment({ invoiceId, amount, method: method as (typeof MANUAL_METHODS)[number], reference, recordedById: user.id });
    await audit({ user, action: "payment.record", entity: "Payment", entityId: payment.id, details: { invoiceId, amount, method } });
  } catch (e) {
    return fail(errorMessage(e), { amount: errorMessage(e) });
  }
  revalidatePath(`/admin/billing/${invoiceId}`);
  revalidatePath("/admin/billing");
  revalidatePath("/admin/payments");
  return ok(`${formatPaise(amount)} recorded`);
}

export async function sendPaymentLinkAction(invoiceId: string): Promise<ActionState> {
  const user = await requireStaff("billing");
  const inv = await db.invoice.findUnique({ where: { id: invoiceId }, include: { patient: { include: { account: true } } } });
  if (!inv) return fail("Invoice not found.");
  if (inv.status === "CANCELLED" || inv.status === "REFUNDED") return fail("This invoice is closed.");
  const due = balanceDue(inv);
  if (due <= 0) return fail("Nothing is due on this invoice.");
  await notifyPatient(inv.patient, "PAYMENT_DUE", {
    name: inv.patient.firstName,
    amount: formatPaise(due),
    invoice: inv.number,
    link: `${siteUrl()}/portal/invoices?pay=${inv.id}`,
  });
  await audit({ user, action: "invoice.payment_link", entity: "Invoice", entityId: inv.id, details: { amount: due } });
  revalidatePath("/admin/notifications");
  return ok("Payment link sent by SMS/WhatsApp");
}

export async function refundPaymentAction(paymentId: string, _prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireStaff("refunds");
  const amount = parseRupeesToPaise(str(form, "amount"));
  if (!amount) return fail("Enter the refund amount.", { amount: "Enter an amount greater than zero" });
  const reason = str(form, "reason").slice(0, 300);
  if (reason.length < 3) return fail("Add a short reason for the refund.", { reason: "Add a reason" });
  const p = await db.payment.findUnique({ where: { id: paymentId }, select: { invoiceId: true } });
  if (!p) return fail("Payment not found.");
  try {
    // refundPayment validates, talks to the gateway when needed, and writes the audit entry.
    await refundPayment(paymentId, amount, reason, { id: user.id, name: user.name });
  } catch (e) {
    return fail(errorMessage(e, "The refund couldn't be processed. Try again."));
  }
  revalidatePath(`/admin/billing/${p.invoiceId}`);
  revalidatePath("/admin/billing");
  revalidatePath("/admin/payments");
  return ok(`Refund of ${formatPaise(amount)} recorded`);
}

export async function cancelInvoiceAction(invoiceId: string): Promise<ActionState> {
  const user = await requireStaff("billing");
  const inv = await db.invoice.findUnique({ where: { id: invoiceId }, include: { payments: { select: { status: true } } } });
  if (!inv) return fail("Invoice not found.");
  if (inv.status === "CANCELLED") return fail("This invoice is already cancelled.");
  if (inv.amountPaid > 0 || inv.payments.some((p) => p.status === "SUCCESS" || p.status === "PARTIALLY_REFUNDED"))
    return fail("This invoice has payments. Refund them first, then cancel.");
  await db.$transaction([
    db.invoice.update({ where: { id: inv.id }, data: { status: "CANCELLED" } }),
    // Close any open online checkout so it can't be credited later.
    db.payment.updateMany({ where: { invoiceId: inv.id, status: "PENDING" }, data: { status: "FAILED", failureReason: "Invoice cancelled" } }),
  ]);
  await audit({ user, action: "invoice.cancel", entity: "Invoice", entityId: inv.id, details: { number: inv.number, total: inv.total } });
  revalidatePath(`/admin/billing/${inv.id}`);
  revalidatePath("/admin/billing");
  return ok("Invoice cancelled");
}
