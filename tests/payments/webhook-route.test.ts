import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const confirmOrder = vi.hoisted(() => vi.fn());
const syncRefundStatus = vi.hoisted(() => vi.fn());
vi.mock("@/server/payments/service", () => ({ confirmOrder, syncRefundStatus }));

import { POST } from "@/app/api/payments/cashfree/webhook/route";

const SECRET = "cf_webhook_test_secret";

function request(body: string, opts: { ts?: string; secret?: string; signature?: string | null } = {}) {
  const ts = opts.ts ?? String(Date.now());
  const signature = opts.signature === undefined ? createHmac("sha256", opts.secret ?? SECRET).update(ts + body).digest("base64") : opts.signature;
  const headers: Record<string, string> = { "content-type": "application/json", "x-webhook-timestamp": ts };
  if (signature) headers["x-webhook-signature"] = signature;
  return new Request("http://localhost/api/payments/cashfree/webhook", { method: "POST", body, headers });
}

const successEvent = JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: "ND_test" }, payment: { payment_status: "SUCCESS" } } });

beforeEach(() => {
  vi.stubEnv("CASHFREE_SECRET_KEY", SECRET);
  confirmOrder.mockReset().mockResolvedValue({ status: "SUCCESS" });
  syncRefundStatus.mockReset();
});

describe("POST /api/payments/cashfree/webhook", () => {
  it("confirms the order for a valid payment event (and replays are just re-confirmations)", async () => {
    expect((await POST(request(successEvent))).status).toBe(200);
    expect((await POST(request(successEvent))).status).toBe(200);
    expect(confirmOrder).toHaveBeenCalledTimes(2);
    expect(confirmOrder).toHaveBeenCalledWith("ND_test");
  });

  it("handles failed and dropped events the same way", async () => {
    for (const type of ["PAYMENT_FAILED_WEBHOOK", "PAYMENT_USER_DROPPED_WEBHOOK"]) {
      const res = await POST(request(JSON.stringify({ type, data: { order: { order_id: "ND_x" } } })));
      expect(res.status).toBe(200);
    }
    expect(confirmOrder).toHaveBeenCalledTimes(2);
  });

  it("returns 401 for a bad or missing signature, without touching payments", async () => {
    expect((await POST(request(successEvent, { secret: "wrong" }))).status).toBe(401);
    expect((await POST(request(successEvent, { signature: null }))).status).toBe(401);
    expect(confirmOrder).not.toHaveBeenCalled();
  });

  it("returns 401 for a stale timestamp", async () => {
    const res = await POST(request(successEvent, { ts: String(Date.now() - 10 * 60_000) }));
    expect(res.status).toBe(401);
    expect(confirmOrder).not.toHaveBeenCalled();
  });

  it("returns 400 for a signed but malformed body", async () => {
    expect((await POST(request("{not json"))).status).toBe(400);
    expect((await POST(request(JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: {} })))).status).toBe(400);
  });

  it("acknowledges unknown events and syncs refund status", async () => {
    expect((await POST(request(JSON.stringify({ type: "SOMETHING_NEW", data: {} })))).status).toBe(200);
    const refund = JSON.stringify({ type: "REFUND_STATUS_WEBHOOK", data: { refund: { cf_refund_id: 42, refund_status: "SUCCESS" } } });
    expect((await POST(request(refund))).status).toBe(200);
    expect(syncRefundStatus).toHaveBeenCalledWith("42", "SUCCESS");
  });

  it("returns 503 so Cashfree retries when confirmation fails", async () => {
    confirmOrder.mockRejectedValueOnce(new Error("network"));
    expect((await POST(request(successEvent))).status).toBe(503);
  });
});
