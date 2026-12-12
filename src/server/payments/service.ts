import "server-only";
import type { Invoice, Payment } from "@prisma/client";
import { db } from "@/lib/db";
import { fullName } from "@/lib/utils";
import { audit } from "@/server/audit";
import { applyRefund, createPendingOnlinePayment, markPaymentFailed, markPaymentSuccess } from "@/server/billing/service";
import { siteUrl } from "@/server/settings";
import { CashfreeError, cashfreeMode, createOrder, createRefund, getOrder, getOrderPayments, isCashfreeMock } from "./cashfree";
import { cfOrderIdFor, resolveCashfreeStatus, rupeesToPaiseExact, toCfPhone, type ConfirmStatus } from "./status";

/** An error whose message is safe to show to the user as-is. */
export class PaymentError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentError";
  }
}

export type StartPaymentResult =
  | { mode: "cashfree"; paymentSessionId: string; environment: "sandbox" | "production"; orderId: string }
  | { mode: "mock"; redirectUrl: string; orderId: string };

export type ConfirmResult = { status: ConfirmStatus; reason?: string | null; payment: Payment; invoice: Invoice };

const REUSE_WINDOW_MS = 15 * 60 * 1000;

const returnUrl = () => `${siteUrl()}/portal/payments/return?order_id={order_id}`;
/** Cashfree requires https for notify_url; locally (http://localhost) we rely on the return-page status fetch. */
const notifyUrl = () => {
  const base = siteUrl();
  return base.startsWith("https://") ? `${base}/api/payments/cashfree/webhook` : null;
};
const mockUrl = (orderId: string) => `/pay/mock?order_id=${encodeURIComponent(orderId)}`;

type AccountLike = { phone: string; email?: string | null; patients: { id: string; deletedAt?: Date | null }[] };

/**
 * Starts (or resumes) an online payment for the invoice's balance due.
 * The account must own the invoice's patient (IDOR guard); the amount always comes from the DB.
 */
export async function startOnlinePayment(invoiceId: string, account: AccountLike): Promise<StartPaymentResult> {
  const invoice = await db.invoice.findUnique({ where: { id: invoiceId }, include: { patient: true } });
  const owns = invoice && account.patients.some((p) => p.id === invoice.patientId && !p.deletedAt);
  if (!invoice || !owns) throw new PaymentError("We couldn't find that bill on your account.");
  if (invoice.status === "DRAFT") throw new PaymentError("This bill isn't ready for payment yet. Please check with the front desk.");
  if (invoice.status === "CANCELLED" || invoice.status === "REFUNDED") throw new PaymentError("This bill can no longer be paid online.");
  const due = invoice.total - invoice.amountPaid;
  if (due <= 0) throw new PaymentError("This bill is already paid.");

  const mock = isCashfreeMock();

  // Reuse a recent checkout for the same invoice & amount rather than piling up PENDING rows.
  const recent = await db.payment.findFirst({
    where: {
      invoiceId: invoice.id,
      method: "CASHFREE",
      status: "PENDING",
      amount: due,
      cfOrderId: { not: null },
      createdAt: { gte: new Date(Date.now() - REUSE_WINDOW_MS) },
      ...(mock ? {} : { paymentSessionId: { not: null } }),
    },
    orderBy: { createdAt: "desc" },
  });
  if (recent?.cfOrderId) {
    if (mock) return { mode: "mock", redirectUrl: mockUrl(recent.cfOrderId), orderId: recent.cfOrderId };
    if (recent.paymentSessionId) return { mode: "cashfree", paymentSessionId: recent.paymentSessionId, environment: cashfreeMode(), orderId: recent.cfOrderId };
  }

  let payment: Payment;
  try {
    payment = await createPendingOnlinePayment(invoice.id);
  } catch (e) {
    throw new PaymentError(e instanceof Error ? e.message : "This bill can't be paid right now.");
  }
  const orderId = cfOrderIdFor(payment.id);

  if (mock) {
    await db.payment.update({ where: { id: payment.id }, data: { cfOrderId: orderId } });
    return { mode: "mock", redirectUrl: mockUrl(orderId), orderId };
  }

  const phone = toCfPhone(invoice.patient.phone) ?? toCfPhone(account.phone);
  if (!phone) {
    await markPaymentFailed(payment.id, "No valid mobile number for checkout");
    throw new PaymentError("Add a valid 10-digit mobile number to your profile to pay online.");
  }

  try {
    const order = await createOrder({
      orderId,
      amountPaise: payment.amount,
      customer: { id: invoice.patientId, phone, name: fullName(invoice.patient), email: invoice.patient.email ?? account.email },
      returnUrl: returnUrl(),
      notifyUrl: notifyUrl(),
      note: `Invoice ${invoice.number}`,
    });
    if (!order.payment_session_id) throw new CashfreeError("Missing payment_session_id", 502);
    await db.payment.update({ where: { id: payment.id }, data: { cfOrderId: orderId, paymentSessionId: order.payment_session_id } });
    return { mode: "cashfree", paymentSessionId: order.payment_session_id, environment: cashfreeMode(), orderId };
  } catch (e) {
    console.error("cashfree.createOrder failed", { paymentId: payment.id, status: e instanceof CashfreeError ? e.status : undefined });
    await markPaymentFailed(payment.id, "Could not start checkout");
    throw new PaymentError("We couldn't open the payment page. Please try again in a minute.");
  }
}

/**
 * Brings our Payment in line with Cashfree's server-side view of the order and returns the result.
 * The only places a payment is credited: here (server-side fetch) and the signed webhook (which calls this).
 * Returns null when the order id isn't ours.
 */
export async function confirmOrder(orderId: string): Promise<ConfirmResult | null> {
  if (!orderId || orderId.length > 64) return null;
  const payment = await db.payment.findUnique({ where: { cfOrderId: orderId }, include: { invoice: true } });
  if (!payment) return null;

  const done = (status: ConfirmStatus, p: Payment, invoice: Invoice): ConfirmResult => ({ status, reason: p.failureReason, payment: p, invoice });
  const settled = payment.status === "SUCCESS" || payment.status === "REFUNDED" || payment.status === "PARTIALLY_REFUNDED";
  if (settled) return done("SUCCESS", payment, payment.invoice);

  if (isCashfreeMock() || payment.method !== "CASHFREE") {
    return done(payment.status === "FAILED" ? "FAILED" : "PENDING", payment, payment.invoice);
  }

  const [order, attempts] = await Promise.all([getOrder(orderId), getOrderPayments(orderId)]);
  const resolved = resolveCashfreeStatus(order, attempts);

  if (resolved.status === "SUCCESS") {
    // Defence in depth: never credit an order whose amount doesn't match what we asked for.
    if (rupeesToPaiseExact(order.order_amount) !== payment.amount) {
      console.error("cashfree amount mismatch", { paymentId: payment.id });
      return done("PENDING", payment, payment.invoice);
    }
    await markPaymentSuccess(payment.id, { cfPaymentId: resolved.cfPaymentId });
  } else if (resolved.status === "FAILED") {
    await markPaymentFailed(payment.id, resolved.reason);
  }

  const fresh = await db.payment.findUniqueOrThrow({ where: { id: payment.id }, include: { invoice: true } });
  const status: ConfirmStatus =
    fresh.status === "PENDING" ? "PENDING" : fresh.status === "FAILED" ? "FAILED" : "SUCCESS";
  return done(status, fresh, fresh.invoice);
}

/**
 * Refunds (part of) a successful payment. Cashfree payments are refunded at the gateway first, then recorded;
 * offline payments (cash/UPI/card/bank) are just recorded — the money is returned at the desk.
 */
export async function refundPayment(paymentId: string, amountPaise: number, reason: string | null, user: { id: string; name: string }): Promise<void> {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) throw new Error("Enter a refund amount greater than zero.");
  const payment = await db.payment.findUnique({ where: { id: paymentId }, include: { _count: { select: { refunds: true } } } });
  if (!payment) throw new Error("Payment not found.");
  if (payment.status !== "SUCCESS" && payment.status !== "PARTIALLY_REFUNDED") throw new Error("Only successful payments can be refunded.");
  const refundable = payment.amount - payment.refundedAmount;
  if (amountPaise > refundable) throw new Error("The refund is more than what's left on this payment.");
  const note = reason?.trim() || null;

  let cfRefundId: string | undefined;
  let gatewayStatus: string | undefined;
  if (payment.method === "CASHFREE" && !isCashfreeMock()) {
    if (!payment.cfOrderId) throw new Error("This payment has no Cashfree order, so it can't be refunded online.");
    // Deterministic id (payment + refund number + amount): a retry after a partial failure replays, never double-refunds.
    const refundId = `R${payment.id.slice(0, 25)}N${payment._count.refunds + 1}A${amountPaise}`.slice(0, 40);
    try {
      const refund = await createRefund(payment.cfOrderId, refundId, amountPaise, note);
      cfRefundId = String(refund.cf_refund_id);
      gatewayStatus = refund.refund_status;
    } catch (e) {
      console.error("cashfree.createRefund failed", { paymentId, status: e instanceof CashfreeError ? e.status : undefined });
      throw new Error("Cashfree couldn't process this refund. Try again in a few minutes, or refund it from the Cashfree dashboard.");
    }
    if (gatewayStatus === "CANCELLED" || gatewayStatus === "REJECTED") {
      throw new Error("Cashfree rejected this refund. Check the payment in the Cashfree dashboard.");
    }
  }

  await applyRefund(payment.id, amountPaise, note, cfRefundId);
  if (cfRefundId && gatewayStatus && gatewayStatus !== "SUCCESS") {
    await db.refund.updateMany({ where: { paymentId: payment.id, cfRefundId }, data: { status: gatewayStatus } });
  }
  await audit({
    user,
    action: "payment.refund",
    entity: "Payment",
    entityId: payment.id,
    details: { amount: amountPaise, method: payment.method, ...(cfRefundId ? { cfRefundId, gatewayStatus } : {}) },
  });
}

/** Updates a refund row from a signed REFUND_STATUS_WEBHOOK. Unknown refunds are ignored. */
export async function syncRefundStatus(cfRefundId: string, status: string) {
  if (!cfRefundId || !status) return;
  await db.refund.updateMany({ where: { cfRefundId }, data: { status: status.slice(0, 40) } });
}
