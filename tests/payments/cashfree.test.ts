import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { verifyWebhookSignature } from "@/server/payments/cashfree";
import { cfOrderIdFor, isStaleTimestamp, paiseToRupees, resolveCashfreeStatus, rupeesToPaiseExact, toCfPhone } from "@/server/payments/status";

const SECRET = "cf_test_secret_key";
const sign = (ts: string, body: string, secret = SECRET) => createHmac("sha256", secret).update(ts + body).digest("base64");

describe("verifyWebhookSignature", () => {
  const body = JSON.stringify({ type: "PAYMENT_SUCCESS_WEBHOOK", data: { order: { order_id: "ND_abc", order_amount: 1500 } } });
  const ts = String(Date.now());

  it("accepts a valid signature over the raw body", () => {
    expect(verifyWebhookSignature(body, ts, sign(ts, body), SECRET)).toBe(true);
  });

  it("rejects a tampered body", () => {
    const tampered = body.replace("1500", "15");
    expect(verifyWebhookSignature(tampered, ts, sign(ts, body), SECRET)).toBe(false);
  });

  it("rejects a tampered timestamp", () => {
    expect(verifyWebhookSignature(body, String(Number(ts) + 1), sign(ts, body), SECRET)).toBe(false);
  });

  it("rejects a signature made with the wrong secret", () => {
    expect(verifyWebhookSignature(body, ts, sign(ts, body, "someone_else"), SECRET)).toBe(false);
  });

  it("rejects missing headers or secret", () => {
    expect(verifyWebhookSignature(body, null, sign(ts, body), SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, ts, null, SECRET)).toBe(false);
    expect(verifyWebhookSignature(body, ts, sign(ts, body), "")).toBe(false);
    expect(verifyWebhookSignature(body, ts, "not-base64-%%%", SECRET)).toBe(false);
  });
});

describe("isStaleTimestamp", () => {
  const now = 1_760_000_000_000;
  it("accepts timestamps within 5 minutes (ms and s)", () => {
    expect(isStaleTimestamp(String(now - 60_000), now)).toBe(false);
    expect(isStaleTimestamp(String(now + 60_000), now)).toBe(false);
    expect(isStaleTimestamp(String(Math.floor(now / 1000) - 120), now)).toBe(false);
  });
  it("rejects old, future-skewed, missing or junk timestamps", () => {
    expect(isStaleTimestamp(String(now - 6 * 60_000), now)).toBe(true);
    expect(isStaleTimestamp(String(now + 6 * 60_000), now)).toBe(true);
    expect(isStaleTimestamp(null, now)).toBe(true);
    expect(isStaleTimestamp("", now)).toBe(true);
    expect(isStaleTimestamp("yesterday", now)).toBe(true);
  });
});

describe("resolveCashfreeStatus", () => {
  const p = (payment_status: string, extra: Record<string, unknown> = {}) => ({ cf_payment_id: 123, payment_status, ...extra });

  it("is SUCCESS when any attempt succeeded, returning its id", () => {
    expect(resolveCashfreeStatus({ order_status: "PAID" }, [p("FAILED"), { ...p("SUCCESS"), cf_payment_id: 987 }])).toEqual({
      status: "SUCCESS",
      cfPaymentId: "987",
    });
    expect(resolveCashfreeStatus({ order_status: "PAID" }, []).status).toBe("SUCCESS");
  });

  it("is PENDING with no attempts or an attempt in flight", () => {
    expect(resolveCashfreeStatus({ order_status: "ACTIVE" }, []).status).toBe("PENDING");
    expect(resolveCashfreeStatus({ order_status: "ACTIVE" }, [p("FAILED"), p("PENDING")]).status).toBe("PENDING");
  });

  it("is FAILED when the latest attempt failed or was dropped", () => {
    const failed = resolveCashfreeStatus({ order_status: "ACTIVE" }, [p("FAILED", { payment_message: "Insufficient funds" })]);
    expect(failed).toMatchObject({ status: "FAILED", reason: "Insufficient funds" });
    expect(resolveCashfreeStatus({ order_status: "ACTIVE" }, [p("USER_DROPPED")]).status).toBe("FAILED");
  });

  it("is FAILED when the order expired without success", () => {
    expect(resolveCashfreeStatus({ order_status: "EXPIRED" }, []).status).toBe("FAILED");
    expect(resolveCashfreeStatus({ order_status: "TERMINATED" }, [p("USER_DROPPED")]).status).toBe("FAILED");
  });
});

describe("helpers", () => {
  it("builds Cashfree-safe order ids", () => {
    const id = cfOrderIdFor("cmabc123def456ghi789jkl0m");
    expect(id).toMatch(/^[A-Za-z0-9_-]{3,45}$/);
  });
  it("converts paise and rupees exactly", () => {
    expect(paiseToRupees(150050)).toBe(1500.5);
    expect(rupeesToPaiseExact(1500.5)).toBe(150050);
    expect(rupeesToPaiseExact(0.29)).toBe(29);
  });
  it("normalises Indian mobile numbers", () => {
    expect(toCfPhone("+91 98765 43210")).toBe("9876543210");
    expect(toCfPhone("09876543210")).toBe("9876543210");
    expect(toCfPhone("12345")).toBeNull();
    expect(toCfPhone(null)).toBeNull();
  });
});
