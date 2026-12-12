import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const auditSpy = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("@/server/audit", () => ({ audit: auditSpy }));

import { db } from "@/lib/db";
import { markPaymentSuccess } from "@/server/billing/service";
import { refundPayment } from "@/server/payments/service";

/**
 * DB-backed checks against the local Postgres (port 5433, DATABASE_URL from .env).
 * Each run creates its own patient/invoices with a random suffix and removes them afterwards.
 * Note: if the seed runs (TRUNCATE) concurrently these can fail spuriously.
 */
const suffix = randomBytes(4).toString("hex");
let patientId = "";

async function makeInvoice(total: number) {
  return db.invoice.create({
    data: { number: `TEST-PAY-${suffix}-${randomBytes(3).toString("hex")}`, patientId, subtotal: total, total, status: "ISSUED" },
  });
}

async function makePayment(invoiceId: string, amount: number, method: "CASHFREE" | "CASH", status: "PENDING" | "SUCCESS" = "PENDING") {
  return db.payment.create({
    data: { receiptNo: `TEST-RCP-${suffix}-${randomBytes(3).toString("hex")}`, invoiceId, patientId, amount, method, status },
  });
}

beforeAll(async () => {
  const patient = await db.patient.create({
    data: { patientCode: `TEST-${suffix}`, firstName: "Payment", lastName: "Test", phone: "9000000000" },
  });
  patientId = patient.id;
});

afterAll(async () => {
  if (patientId) {
    await db.notification.deleteMany({ where: { patientId } });
    await db.patient.deleteMany({ where: { id: patientId } }); // cascades invoices, payments, refunds
  }
  await db.$disconnect();
});

describe("markPaymentSuccess", () => {
  it("credits the invoice exactly once under concurrent confirmation", async () => {
    const invoice = await makeInvoice(150000);
    const payment = await makePayment(invoice.id, 150000, "CASHFREE");

    const results = await Promise.all([
      markPaymentSuccess(payment.id, { cfPaymentId: "cf_1" }),
      markPaymentSuccess(payment.id, { cfPaymentId: "cf_1" }),
      markPaymentSuccess(payment.id, { cfPaymentId: "cf_1" }),
    ]);
    expect(results.filter((r) => r.applied)).toHaveLength(1);

    const after = await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } });
    expect(after.amountPaid).toBe(150000);
    expect(after.status).toBe("PAID");
    const p = await db.payment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(p.status).toBe("SUCCESS");
    expect(p.cfPaymentId).toBe("cf_1");

    // A replayed confirmation later is still a no-op.
    expect((await markPaymentSuccess(payment.id)).applied).toBe(false);
    expect((await db.invoice.findUniqueOrThrow({ where: { id: invoice.id } })).amountPaid).toBe(150000);
  });
});

describe("refundPayment", () => {
  const user = { id: "test-user", name: "Test Accountant" };

  it("records a partial then full refund for a cash payment", async () => {
    const invoice = await makeInvoice(100000);
    const payment = await makePayment(invoice.id, 100000, "CASH");
    await markPaymentSuccess(payment.id);

    await refundPayment(payment.id, 40000, "Treatment changed", user);
    let p = await db.payment.findUniqueOrThrow({ where: { id: payment.id }, include: { refunds: true, invoice: true } });
    expect(p.refundedAmount).toBe(40000);
    expect(p.status).toBe("PARTIALLY_REFUNDED");
    expect(p.refunds).toHaveLength(1);
    expect(p.refunds[0].cfRefundId).toBeNull();
    expect(p.invoice.amountPaid).toBe(60000);
    expect(p.invoice.status).toBe("PARTIALLY_PAID");
    expect(auditSpy).toHaveBeenCalledWith(expect.objectContaining({ action: "payment.refund", entity: "Payment", entityId: payment.id, user }));

    await refundPayment(payment.id, 60000, null, user);
    p = await db.payment.findUniqueOrThrow({ where: { id: payment.id }, include: { refunds: true, invoice: true } });
    expect(p.refundedAmount).toBe(100000);
    expect(p.status).toBe("REFUNDED");
    expect(p.invoice.amountPaid).toBe(0);
    expect(p.invoice.status).toBe("REFUNDED");
  });

  it("rejects over-refunds and non-successful payments with clear messages", async () => {
    const invoice = await makeInvoice(50000);
    const pending = await makePayment(invoice.id, 50000, "CASH");
    await expect(refundPayment(pending.id, 1000, null, user)).rejects.toThrow(/Only successful payments/);

    await markPaymentSuccess(pending.id);
    await expect(refundPayment(pending.id, 50001, null, user)).rejects.toThrow(/more than/);
    await expect(refundPayment(pending.id, 0, null, user)).rejects.toThrow(/greater than zero/);
    await expect(refundPayment("does-not-exist", 100, null, user)).rejects.toThrow(/not found/);
  });
});
