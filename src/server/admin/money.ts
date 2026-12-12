/** Pure money parsing for staff forms. Inputs are rupees as typed; outputs are integer paise. */

/**
 * Parses a rupee amount typed by staff ("1,500", "₹ 1500.50", "1500") into integer paise.
 * Returns null for empty, negative or malformed input. More than 2 decimals is rejected.
 */
export function parseRupeesToPaise(input: string | number | null | undefined): number | null {
  if (input === null || input === undefined) return null;
  if (typeof input === "number") return Number.isFinite(input) && input >= 0 ? Math.round(input * 100) : null;
  const s = input.replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

/** Integer paise → editable rupee string ("1500" or "1500.50"). */
export function paiseToRupeeInput(paise: number): string {
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return p ? `${r}.${String(p).padStart(2, "0")}` : String(r);
}

export type DraftLine = {
  serviceId?: string | null;
  description: string;
  quantity: number | string;
  unitPriceRupees: number | string;
  gstPercent: number | string;
};

export type PaiseLine = { serviceId: string | null; description: string; quantity: number; unitPrice: number; gstPercent: number };

/**
 * Converts invoice-builder lines (₹) into service lines (paise), validating each.
 * Returns `{ lines }` or `{ error, index }` for the first bad line.
 */
export function draftLinesToPaise(draft: DraftLine[]): { lines: PaiseLine[]; error?: undefined } | { error: string; index: number } {
  const lines: PaiseLine[] = [];
  for (let i = 0; i < draft.length; i++) {
    const d = draft[i];
    const description = String(d.description ?? "").trim();
    const quantity = Number(d.quantity);
    const unitPrice = parseRupeesToPaise(d.unitPriceRupees);
    const gstPercent = Number(d.gstPercent || 0);
    if (!description) return { error: `Line ${i + 1}: add a description`, index: i };
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) return { error: `Line ${i + 1}: quantity must be a whole number from 1 to 999`, index: i };
    if (unitPrice === null) return { error: `Line ${i + 1}: enter a valid price in rupees`, index: i };
    if (!Number.isInteger(gstPercent) || gstPercent < 0 || gstPercent > 28) return { error: `Line ${i + 1}: GST must be between 0 and 28%`, index: i };
    lines.push({ serviceId: d.serviceId || null, description: description.slice(0, 200), quantity, unitPrice, gstPercent });
  }
  if (!lines.length) return { error: "Add at least one item", index: -1 };
  return { lines };
}
