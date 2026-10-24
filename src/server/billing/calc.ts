/** Pure invoice maths. All amounts are integer paise. */
export type LineInput = { quantity: number; unitPrice: number; gstPercent: number };

export function computeInvoice(lines: LineInput[], discount = 0) {
  const items = lines.map((l) => ({ ...l, amount: Math.max(0, Math.round(l.quantity * l.unitPrice)) }));
  const subtotal = items.reduce((s, i) => s + i.amount, 0);
  const safeDiscount = Math.min(Math.max(0, Math.round(discount)), subtotal);
  // The discount is apportioned across lines before GST, so tax applies to the discounted value.
  const tax = items.reduce((s, i) => {
    const share = subtotal === 0 ? 0 : (i.amount / subtotal) * safeDiscount;
    return s + Math.round(((i.amount - share) * i.gstPercent) / 100);
  }, 0);
  return { items, subtotal, discount: safeDiscount, tax, total: subtotal - safeDiscount + tax };
}

export function invoiceStatusAfterPayment(total: number, amountPaid: number) {
  if (amountPaid <= 0) return "ISSUED" as const;
  if (amountPaid >= total) return "PAID" as const;
  return "PARTIALLY_PAID" as const;
}

export const balanceDue = (inv: { total: number; amountPaid: number }) => Math.max(0, inv.total - inv.amountPaid);
