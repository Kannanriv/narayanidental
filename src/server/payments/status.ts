/**
 * Pure helpers for the Cashfree integration (no secrets, no I/O) — safe to unit test.
 * Amounts in our DB are integer paise; Cashfree speaks rupees with two decimals.
 */

export type CfOrderStatus = "ACTIVE" | "PAID" | "EXPIRED" | "TERMINATED" | "TERMINATION_REQUESTED";
export type CfPaymentStatus = "SUCCESS" | "FAILED" | "PENDING" | "USER_DROPPED" | "CANCELLED" | "VOID" | "NOT_ATTEMPTED" | "FLAGGED";

export type ConfirmStatus = "SUCCESS" | "PENDING" | "FAILED";

/** Max allowed clock skew between Cashfree's webhook timestamp and our clock. */
export const WEBHOOK_MAX_SKEW_MS = 5 * 60 * 1000;

/** Our Cashfree order id for a Payment row (3–45 chars, letters/digits/_/-). */
export const cfOrderIdFor = (paymentId: string) => `ND_${paymentId}`;

export const paiseToRupees = (paise: number) => Number((paise / 100).toFixed(2));
export const rupeesToPaiseExact = (rupees: number) => Math.round(rupees * 100);

/**
 * `x-webhook-timestamp` is epoch milliseconds in Cashfree's examples (13 digits); accept seconds too.
 * Returns true when the timestamp is missing, unparsable or further than `maxSkewMs` from `now`.
 */
export function isStaleTimestamp(timestamp: string | null | undefined, now = Date.now(), maxSkewMs = WEBHOOK_MAX_SKEW_MS) {
  if (!timestamp || !/^\d{9,14}$/.test(timestamp.trim())) return true;
  const n = Number(timestamp.trim());
  const ms = n < 1e12 ? n * 1000 : n;
  return Math.abs(now - ms) > maxSkewMs;
}

/** Cashfree wants a 10-digit Indian mobile number. */
export function toCfPhone(phone: string | null | undefined): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  const ten = digits.length > 10 ? digits.slice(-10) : digits;
  return /^[6-9]\d{9}$/.test(ten) ? ten : null;
}

type PaymentLike = { cf_payment_id: string | number; payment_status: string; payment_amount?: number; payment_message?: string | null; payment_time?: string | null };

/**
 * Decides what an order means for us, from Cashfree's server-side view of it.
 * - SUCCESS: order PAID or any attempt SUCCESS (returns that attempt's id)
 * - FAILED: order is closed (expired/terminated) without success, or the latest attempt ended unsuccessfully
 * - PENDING: nothing attempted yet, or an attempt is still in flight
 * A FAILED payment can still turn SUCCESS later (Cashfree allows retries on an ACTIVE order);
 * `markPaymentSuccess` accepts FAILED → SUCCESS, so this is safe.
 */
export function resolveCashfreeStatus(
  order: { order_status: string },
  payments: PaymentLike[],
): { status: ConfirmStatus; cfPaymentId?: string; reason?: string } {
  const success = payments.find((p) => p.payment_status === "SUCCESS");
  if (success) return { status: "SUCCESS", cfPaymentId: String(success.cf_payment_id) };
  if (order.order_status === "PAID") return { status: "SUCCESS" };

  const inFlight = payments.some((p) => p.payment_status === "PENDING" || p.payment_status === "FLAGGED");
  if (inFlight) return { status: "PENDING" };

  const latest = [...payments].sort((a, b) => Date.parse(b.payment_time ?? "") - Date.parse(a.payment_time ?? "") || 0)[0];
  if (["EXPIRED", "TERMINATED", "TERMINATION_REQUESTED"].includes(order.order_status)) {
    return { status: "FAILED", reason: failureReason(latest) ?? "The payment window expired before the payment was completed." };
  }
  if (latest && ["FAILED", "USER_DROPPED", "CANCELLED", "VOID"].includes(latest.payment_status)) {
    return { status: "FAILED", reason: failureReason(latest) };
  }
  return { status: "PENDING" };
}

function failureReason(p?: PaymentLike): string | undefined {
  if (!p) return undefined;
  if (p.payment_status === "USER_DROPPED") return "The payment was cancelled before it was completed.";
  if (p.payment_status === "CANCELLED" || p.payment_status === "VOID") return "The payment was cancelled.";
  const msg = (p.payment_message ?? "").trim();
  return msg ? msg.slice(0, 200) : "Your bank declined the payment.";
}
