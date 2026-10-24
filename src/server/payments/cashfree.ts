import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Cashfree Payment Gateway (PG v3 REST API).
 * When CASHFREE_APP_ID is empty the app runs in "mock" mode: checkout goes to a local
 * simulated payment page so the whole flow can be exercised without keys.
 */
const API_VERSION = "2023-08-01";

export const cashfreeMode = (): "sandbox" | "production" => (process.env.CASHFREE_ENV === "production" ? "production" : "sandbox");
export const isCashfreeMock = () => !process.env.CASHFREE_APP_ID;

const baseUrl = () => (cashfreeMode() === "production" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg");

async function cf<T>(path: string, init: { method: "GET" | "POST"; body?: unknown; idempotencyKey?: string }): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    method: init.method,
    headers: {
      "content-type": "application/json",
      "x-api-version": API_VERSION,
      "x-client-id": process.env.CASHFREE_APP_ID ?? "",
      "x-client-secret": process.env.CASHFREE_SECRET_KEY ?? "",
      ...(init.idempotencyKey ? { "x-idempotency-key": init.idempotencyKey } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Cashfree ${res.status}: ${(data as { message?: string }).message ?? res.statusText}`);
  return data as T;
}

export type CfOrder = {
  cf_order_id: string;
  order_id: string;
  order_amount: number;
  order_status: "ACTIVE" | "PAID" | "EXPIRED" | "TERMINATED" | "TERMINATION_REQUESTED";
  payment_session_id: string;
};

export type CfPayment = {
  cf_payment_id: string | number;
  payment_status: "SUCCESS" | "FAILED" | "PENDING" | "USER_DROPPED" | "CANCELLED" | "VOID" | "NOT_ATTEMPTED";
  payment_amount: number;
  payment_group?: string;
  payment_message?: string;
};

export async function createOrder(input: {
  orderId: string;
  amountPaise: number;
  customer: { id: string; phone: string; name: string; email?: string | null };
  returnUrl: string;
  notifyUrl: string;
  note?: string;
}): Promise<CfOrder> {
  return cf<CfOrder>("/orders", {
    method: "POST",
    body: {
      order_id: input.orderId,
      order_amount: Number((input.amountPaise / 100).toFixed(2)),
      order_currency: "INR",
      customer_details: {
        customer_id: input.customer.id,
        customer_phone: input.customer.phone,
        customer_name: input.customer.name,
        customer_email: input.customer.email || undefined,
      },
      order_meta: { return_url: input.returnUrl, notify_url: input.notifyUrl },
      order_note: input.note,
    },
  });
}

export const getOrder = (orderId: string) => cf<CfOrder>(`/orders/${encodeURIComponent(orderId)}`, { method: "GET" });

export const getOrderPayments = (orderId: string) => cf<CfPayment[]>(`/orders/${encodeURIComponent(orderId)}/payments`, { method: "GET" });

export async function createRefund(orderId: string, refundId: string, amountPaise: number, note?: string) {
  return cf<{ cf_refund_id: string; refund_status: string }>(`/orders/${encodeURIComponent(orderId)}/refunds`, {
    method: "POST",
    body: { refund_amount: Number((amountPaise / 100).toFixed(2)), refund_id: refundId, refund_note: note },
    idempotencyKey: refundId,
  });
}

/** Webhook signature: base64(HMAC_SHA256(timestamp + rawBody, secretKey)) */
export function verifyWebhookSignature(rawBody: string, timestamp: string | null, signature: string | null, secret = process.env.CASHFREE_SECRET_KEY ?? "") {
  if (!timestamp || !signature || !secret) return false;
  const expected = createHmac("sha256", secret).update(timestamp + rawBody).digest("base64");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
