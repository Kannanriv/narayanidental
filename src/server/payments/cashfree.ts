import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { paiseToRupees, type CfOrderStatus, type CfPaymentStatus } from "./status";

/**
 * Cashfree Payment Gateway (PG REST API, x-api-version 2023-08-01).
 * When CASHFREE_APP_ID is empty the app runs in "mock" mode: checkout goes to a local
 * simulated payment page (/pay/mock) so the whole flow can be exercised without keys.
 *
 * Env: CASHFREE_ENV (sandbox|production), CASHFREE_APP_ID, CASHFREE_SECRET_KEY.
 * Webhooks are signed with the same secret key. The webhook version configured in the
 * Cashfree dashboard should be 2023-08-01 (payload: { type, event_time, data: { order, payment, ... } }).
 */
const API_VERSION = "2023-08-01";
const TIMEOUT_MS = 15_000;

export const cashfreeMode = (): "sandbox" | "production" => (process.env.CASHFREE_ENV === "production" ? "production" : "sandbox");
export const isCashfreeMock = () => !process.env.CASHFREE_APP_ID;

const baseUrl = () => (cashfreeMode() === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg");

/** Error from the Cashfree API. `message` is Cashfree's (may be technical) — show users a friendly message instead. */
export class CashfreeError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = "CashfreeError";
  }
}

async function cf<T>(path: string, init: { method: "GET" | "POST"; body?: unknown; idempotencyKey?: string }): Promise<T> {
  if (isCashfreeMock()) throw new CashfreeError("Cashfree is not configured (mock mode)", 0);
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method: init.method,
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "x-api-version": API_VERSION,
        "x-client-id": process.env.CASHFREE_APP_ID ?? "",
        "x-client-secret": process.env.CASHFREE_SECRET_KEY ?? "",
        ...(init.idempotencyKey ? { "x-idempotency-key": init.idempotencyKey } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new CashfreeError("Could not reach Cashfree", 0, "network_error");
  }
  const data = (await res.json().catch(() => ({}))) as { message?: string; code?: string };
  if (!res.ok) throw new CashfreeError(`Cashfree ${res.status}: ${data.message ?? res.statusText}`, res.status, data.code);
  return data as T;
}

export type CfOrder = {
  cf_order_id: string | number;
  order_id: string;
  order_amount: number;
  order_currency: string;
  order_status: CfOrderStatus;
  payment_session_id: string;
  order_expiry_time?: string;
};

export type CfPayment = {
  cf_payment_id: string | number;
  order_id?: string;
  payment_status: CfPaymentStatus;
  payment_amount: number;
  payment_currency?: string;
  payment_group?: string;
  payment_message?: string | null;
  payment_time?: string | null;
  bank_reference?: string | null;
};

export type CfRefund = {
  cf_refund_id: string | number;
  refund_id: string;
  order_id: string;
  refund_amount: number;
  refund_status: "SUCCESS" | "PENDING" | "PENDING_APPROVAL" | "CANCELLED" | "ONHOLD" | "REJECTED";
  status_description?: string;
};

/** Clamps optional free text to Cashfree's length rules (min 3), or drops it. */
const text = (s: string | null | undefined, max: number) => {
  const t = (s ?? "").trim();
  return t.length >= 3 ? t.slice(0, max) : undefined;
};

export async function createOrder(input: {
  orderId: string;
  amountPaise: number;
  /** id: 3–50 alphanumeric; phone: 10-digit Indian mobile */
  customer: { id: string; phone: string; name?: string | null; email?: string | null };
  returnUrl: string;
  /** Must be https — omit for local development. */
  notifyUrl?: string | null;
  note?: string;
}): Promise<CfOrder> {
  return cf<CfOrder>("/orders", {
    method: "POST",
    idempotencyKey: input.orderId,
    body: {
      order_id: input.orderId,
      order_amount: paiseToRupees(input.amountPaise),
      order_currency: "INR",
      customer_details: {
        customer_id: input.customer.id,
        customer_phone: input.customer.phone,
        customer_name: text(input.customer.name, 100),
        customer_email: text(input.customer.email, 100),
      },
      order_meta: {
        return_url: input.returnUrl,
        ...(input.notifyUrl?.startsWith("https://") ? { notify_url: input.notifyUrl } : {}),
      },
      order_note: text(input.note, 200),
    },
  });
}

export const getOrder = (orderId: string) => cf<CfOrder>(`/orders/${encodeURIComponent(orderId)}`, { method: "GET" });

export const getOrderPayments = (orderId: string) => cf<CfPayment[]>(`/orders/${encodeURIComponent(orderId)}/payments`, { method: "GET" });

/** refundId: 3–40 alphanumeric chars, unique; also used as the idempotency key so a retry never refunds twice. */
export async function createRefund(orderId: string, refundId: string, amountPaise: number, note?: string | null) {
  return cf<CfRefund>(`/orders/${encodeURIComponent(orderId)}/refunds`, {
    method: "POST",
    body: { refund_amount: paiseToRupees(amountPaise), refund_id: refundId, refund_note: text(note, 100) },
    idempotencyKey: refundId,
  });
}

/**
 * Webhook signature: base64(HMAC_SHA256(timestamp + rawBody, secretKey)).
 * Must be computed over the raw request body, before any JSON parsing.
 */
export function verifyWebhookSignature(rawBody: string, timestamp: string | null, signature: string | null, secret = process.env.CASHFREE_SECRET_KEY ?? "") {
  if (!timestamp || !signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(timestamp + rawBody).digest();
  const given = Buffer.from(signature.trim(), "base64");
  return given.length === expected.length && timingSafeEqual(expected, given);
}
