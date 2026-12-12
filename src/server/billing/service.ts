import type { PaymentMethod, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatPaise } from "@/lib/utils";
import { nextInvoiceNumber, nextReceiptNumber } from "@/server/codes";
import { notifyPatient } from "@/server/notify";
import { getSettings } from "@/server/settings";
import { computeInvoice, invoiceStatusAfterPayment } from "./calc";

export type InvoiceLine = { serviceId?: string | null; description: string; quantity: number; unitPrice: number; gstPercent: number }; // unitPrice in paise

export async function createInvoice(input: {
  patientId: string;
  appointmentId?: string | null;
  lines: InvoiceLine[];
  discount?: number; // paise
  notes?: string | null;
  dueDate?: Date | null;
  isAdvance?: boolean;
}) {
  if (!input.lines.length) throw new Error("Add at least one item");
  const calc = computeInvoice(input.lines, input.discount ?? 0);
  const settings = await getSettings();
  return db.invoice.create({
    data: {
      number: await nextInvoiceNumber(settings.invoicePrefix),
      patientId: input.patientId,
      appointmentId: input.appointmentId ?? null,
      subtotal: calc.subtotal,
      discount: calc.discount,
      tax: calc.tax,
      total: calc.total,
      notes: input.notes ?? null,
      dueDate: input.dueDate ?? null,
      isAdvance: !!input.isAdvance,
      status: calc.total === 0 ? "PAID" : "ISSUED",
      items: {
        create: input.lines.map((l, i) => ({
          serviceId: l.serviceId ?? null,
          description: l.description,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
          gstPercent: l.gstPercent,
          amount: calc.items[i].amount,
        })),
      },
    },
    include: { items: true },
  });
}

/**
 * Applies a successful payment to its invoice inside a transaction. Idempotent: calling it again for a
 * payment that is already SUCCESS does nothing. Used by manual (cash/UPI) payments and by Cashfree confirmation.
 */
export async function markPaymentSuccess(paymentId: string, extra: { cfPaymentId?: string; reference?: string } = {}) {
  const result = await db.$transaction(async (tx) => {
    // Conditional update takes a row lock; a concurrent caller (webhook vs. return URL) re-checks the
    // status after the first commits and updates 0 rows, so the invoice is credited exactly once.
    const claimed = await tx.payment.updateMany({
      where: { id: paymentId, status: { in: ["PENDING", "FAILED"] } },
      data: {
        status: "SUCCESS",
        paidAt: new Date(),
        failureReason: null,
        ...(extra.cfPaymentId ? { cfPaymentId: extra.cfPaymentId } : {}),
        ...(extra.reference ? { reference: extra.reference } : {}),
      },
    });
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { invoice: { select: { status: true } } } });
    if (claimed.count === 0) return { payment, applied: false };
    // Money arrived (e.g. a late webhook) after the invoice was cancelled/refunded: keep the payment as
    // received but don't reopen the invoice — flag it for a manual refund instead.
    if (payment.invoice.status === "CANCELLED" || payment.invoice.status === "REFUNDED") {
      await tx.auditLog.create({
        data: { actor: "system", action: "payment.received_on_closed_invoice", entity: "Payment", entityId: payment.id, details: { invoiceStatus: payment.invoice.status } },
      });
      return { payment, applied: false };
    }
    const invoice = await tx.invoice.update({ where: { id: payment.invoiceId }, data: { amountPaid: { increment: payment.amount } } });
    await tx.invoice.update({ where: { id: invoice.id }, data: { status: invoiceStatusAfterPayment(invoice.total, invoice.amountPaid) } });
    return { payment, applied: true };
  });
  if (result.applied) await sendPaymentReceipt(result.payment.id);
  return result;
}

export async function markPaymentFailed(paymentId: string, reason?: string) {
  return db.payment.updateMany({ where: { id: paymentId, status: "PENDING" }, data: { status: "FAILED", failureReason: reason?.slice(0, 300) } });
}

/** Staff records an offline payment (cash / UPI / card / bank transfer). */
export async function recordManualPayment(input: {
  invoiceId: string;
  amount: number; // paise
  method: Exclude<PaymentMethod, "CASHFREE">;
  reference?: string | null;
  recordedById: string;
}) {
  const invoice = await db.invoice.findUniqueOrThrow({ where: { id: input.invoiceId } });
  const due = invoice.total - invoice.amountPaid;
  if (input.amount <= 0) throw new Error("Enter an amount greater than zero");
  if (input.amount > due) throw new Error(`Amount is more than the balance due (${formatPaise(due)})`);
  const payment = await db.payment.create({
    data: {
      receiptNo: await nextReceiptNumber(),
      invoiceId: invoice.id,
      patientId: invoice.patientId,
      amount: input.amount,
      method: input.method,
      reference: input.reference ?? null,
      recordedById: input.recordedById,
      status: "PENDING",
    },
  });
  await markPaymentSuccess(payment.id);
  return payment;
}

/** Creates a PENDING online payment row for the balance due (amount always from DB, never from client). */
export async function createPendingOnlinePayment(invoiceId: string) {
  const invoice = await db.invoice.findUniqueOrThrow({ where: { id: invoiceId } });
  if (invoice.status === "CANCELLED" || invoice.status === "REFUNDED") throw new Error("This invoice can no longer be paid");
  const due = invoice.total - invoice.amountPaid;
  if (due <= 0) throw new Error("This invoice is already paid");
  return db.payment.create({
    data: { receiptNo: await nextReceiptNumber(), invoiceId: invoice.id, patientId: invoice.patientId, amount: due, method: "CASHFREE", status: "PENDING" },
  });
}

/** Records a refund against a payment and reverses the paid amount on the invoice. */
export async function applyRefund(paymentId: string, amount: number, reason: string | null, cfRefundId?: string) {
  return db.$transaction(async (tx) => {
    const p = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    const refundable = p.amount - p.refundedAmount;
    if (p.status !== "SUCCESS" && p.status !== "PARTIALLY_REFUNDED") throw new Error("Only successful payments can be refunded");
    if (amount <= 0 || amount > refundable) throw new Error(`Refund must be between ₹1 and ${formatPaise(refundable)}`);
    const refundedAmount = p.refundedAmount + amount;
    await tx.refund.create({ data: { paymentId, amount, reason, cfRefundId } });
    await tx.payment.update({ where: { id: paymentId }, data: { refundedAmount, status: refundedAmount >= p.amount ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    const inv = await tx.invoice.findUniqueOrThrow({ where: { id: p.invoiceId } });
    const amountPaid = Math.max(0, inv.amountPaid - amount);
    await tx.invoice.update({
      where: { id: inv.id },
      data: { amountPaid, status: amountPaid === 0 ? "REFUNDED" : invoiceStatusAfterPayment(inv.total, amountPaid) },
    });
  });
}

async function sendPaymentReceipt(paymentId: string) {
  const p = await db.payment.findUnique({ where: { id: paymentId }, include: { invoice: true, patient: { include: { account: true } } } });
  if (!p) return;
  await notifyPatient(p.patient, "PAYMENT_RECEIVED", { amount: formatPaise(p.amount), invoice: p.invoice.number, receipt: p.receiptNo });
}

export const invoiceInclude = {
  items: true,
  payments: { orderBy: { createdAt: "desc" } },
  patient: true,
} satisfies Prisma.InvoiceInclude;

export async function clinicForDocuments() {
  return getSettings();
}
