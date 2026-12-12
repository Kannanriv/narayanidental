import { describe, expect, it } from "vitest";
import { balanceDue, computeInvoice, invoiceStatusAfterPayment } from "@/server/billing/calc";

describe("computeInvoice", () => {
  it("computes line amounts, subtotal and GST in paise", () => {
    const r = computeInvoice([
      { quantity: 1, unitPrice: 150000, gstPercent: 18 },
      { quantity: 2, unitPrice: 25000, gstPercent: 0 },
    ]);
    expect(r.items.map((i) => i.amount)).toEqual([150000, 50000]);
    expect(r.subtotal).toBe(200000);
    expect(r.discount).toBe(0);
    expect(r.tax).toBe(27000);
    expect(r.total).toBe(227000);
  });

  it("apportions the discount across lines before GST", () => {
    // 1,000 @18% + 500 @0%, discount 300 → shares 200 / 100 → taxable 800 → GST 144
    const r = computeInvoice(
      [
        { quantity: 1, unitPrice: 100000, gstPercent: 18 },
        { quantity: 1, unitPrice: 50000, gstPercent: 0 },
      ],
      30000,
    );
    expect(r.discount).toBe(30000);
    expect(r.tax).toBe(14400);
    expect(r.total).toBe(150000 - 30000 + 14400);
  });

  it("rounds fractional tax per line to whole paise", () => {
    const r = computeInvoice([{ quantity: 1, unitPrice: 333, gstPercent: 18 }]); // 59.94
    expect(r.tax).toBe(60);
    expect(Number.isInteger(r.total)).toBe(true);
  });

  it("clamps a discount larger than the subtotal (no negative totals or tax)", () => {
    const r = computeInvoice([{ quantity: 1, unitPrice: 50000, gstPercent: 18 }], 90000);
    expect(r.discount).toBe(50000);
    expect(r.tax).toBe(0);
    expect(r.total).toBe(0);
  });

  it("ignores negative discounts and rounds fractional ones", () => {
    expect(computeInvoice([{ quantity: 1, unitPrice: 10000, gstPercent: 0 }], -500).discount).toBe(0);
    expect(computeInvoice([{ quantity: 1, unitPrice: 10000, gstPercent: 0 }], 99.6).discount).toBe(100);
  });

  it("handles empty lines", () => {
    expect(computeInvoice([], 1000)).toEqual({ items: [], subtotal: 0, discount: 0, tax: 0, total: 0 });
  });

  it("never produces negative line amounts", () => {
    const r = computeInvoice([{ quantity: -1, unitPrice: 10000, gstPercent: 18 }]);
    expect(r.items[0].amount).toBe(0);
    expect(r.total).toBe(0);
  });

  it("total always equals subtotal - discount + tax", () => {
    const r = computeInvoice(
      [
        { quantity: 3, unitPrice: 12345, gstPercent: 12 },
        { quantity: 1, unitPrice: 99999, gstPercent: 18 },
        { quantity: 2, unitPrice: 777, gstPercent: 5 },
      ],
      4321,
    );
    expect(r.total).toBe(r.subtotal - r.discount + r.tax);
  });
});

describe("invoiceStatusAfterPayment", () => {
  it("ISSUED when nothing is paid", () => {
    expect(invoiceStatusAfterPayment(10000, 0)).toBe("ISSUED");
    expect(invoiceStatusAfterPayment(10000, -5)).toBe("ISSUED");
  });
  it("PARTIALLY_PAID when part is paid", () => {
    expect(invoiceStatusAfterPayment(10000, 1)).toBe("PARTIALLY_PAID");
    expect(invoiceStatusAfterPayment(10000, 9999)).toBe("PARTIALLY_PAID");
  });
  it("PAID when fully or over-paid", () => {
    expect(invoiceStatusAfterPayment(10000, 10000)).toBe("PAID");
    expect(invoiceStatusAfterPayment(10000, 12000)).toBe("PAID");
  });
});

describe("balanceDue", () => {
  it("is total minus paid, never negative", () => {
    expect(balanceDue({ total: 10000, amountPaid: 2500 })).toBe(7500);
    expect(balanceDue({ total: 10000, amountPaid: 10000 })).toBe(0);
    expect(balanceDue({ total: 10000, amountPaid: 15000 })).toBe(0);
  });
});
