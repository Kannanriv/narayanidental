import { NextResponse } from "next/server";
import { verifyWebhookSignature } from "@/server/payments/cashfree";
import { confirmOrder, syncRefundStatus } from "@/server/payments/service";
import { isStaleTimestamp } from "@/server/payments/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAYMENT_EVENTS = new Set(["PAYMENT_SUCCESS_WEBHOOK", "PAYMENT_FAILED_WEBHOOK", "PAYMENT_USER_DROPPED_WEBHOOK"]);

type WebhookBody = {
  type?: string;
  data?: {
    order?: { order_id?: string };
    refund?: { cf_refund_id?: string | number; refund_status?: string };
  };
};

/**
 * Cashfree server-to-server notifications (webhook version 2023-08-01).
 * Signature is checked over the raw body before parsing. Payment events re-confirm the order
 * with Cashfree's API (`confirmOrder`) before crediting, which is idempotent per order id, so replays are harmless.
 * Payloads are never logged.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const timestamp = req.headers.get("x-webhook-timestamp");
  const signature = req.headers.get("x-webhook-signature");

  if (!verifyWebhookSignature(raw, timestamp, signature)) return NextResponse.json({ error: "invalid signature" }, { status: 401 });
  if (isStaleTimestamp(timestamp)) return NextResponse.json({ error: "stale timestamp" }, { status: 401 });

  let body: WebhookBody;
  try {
    body = JSON.parse(raw) as WebhookBody;
  } catch {
    return NextResponse.json({ error: "malformed body" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || typeof body.type !== "string") return NextResponse.json({ error: "malformed body" }, { status: 400 });

  try {
    if (PAYMENT_EVENTS.has(body.type)) {
      const orderId = body.data?.order?.order_id;
      if (typeof orderId !== "string" || !orderId) return NextResponse.json({ error: "missing order_id" }, { status: 400 });
      const result = await confirmOrder(orderId);
      return NextResponse.json({ ok: true, handled: !!result });
    }
    if (body.type === "REFUND_STATUS_WEBHOOK") {
      const refund = body.data?.refund;
      if (refund?.cf_refund_id != null && refund.refund_status) await syncRefundStatus(String(refund.cf_refund_id), refund.refund_status);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ ok: true, ignored: true });
  } catch (e) {
    // 5xx makes Cashfree retry later (e.g. its order API was briefly unreachable).
    console.error("cashfree webhook processing failed", { type: body.type, error: e instanceof Error ? e.name : "unknown" });
    return NextResponse.json({ error: "temporarily unavailable" }, { status: 503 });
  }
}
