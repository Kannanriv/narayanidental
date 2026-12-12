/** Shared chart formatting and palette (client-safe). */

export type ValueKind = "inr" | "count" | "percent";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const inrCompact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });
const count = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

/** Values for "inr" are paise. */
export function formatValue(v: number | null | undefined, kind: ValueKind, compact = false): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "–";
  if (kind === "inr") return (compact ? inrCompact : inr).format(v / 100);
  if (kind === "percent") return `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;
  return count.format(v);
}

const dayFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const dowFmt = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** "YYYY-MM-DD" (already an IST calendar date) → "5 Oct" */
export const dayLabel = (s: string, long = false) => (long ? dowFmt : dayFmt).format(new Date(`${s}T00:00:00Z`));

/**
 * Categorical order validated with the dataviz palette checker against the white chart surface
 * (lightness band, chroma floor, CVD separation). Slot 2 is below 3:1 contrast, so every chart
 * with it also ships labels and a table view.
 */
export const SERIES = ["#00849c", "#d38b22", "#7c5cc4", "#c2410c", "#3b82f6", "#4d8a1a"] as const;
export const PRIMARY = "#2d3e61"; // peacock, single-series marks
export const GRID = "#e3e8f0";
export const AXIS_TEXT = "#6b7489";
