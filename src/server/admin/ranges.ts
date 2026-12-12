import { addDays, isValidDateStr } from "@/lib/time";

/** Report date presets. All dates are IST calendar dates "YYYY-MM-DD"; `to` is inclusive. */
export const RANGE_PRESETS = [
  { key: "7d", label: "Last 7 days" },
  { key: "30d", label: "Last 30 days" },
  { key: "90d", label: "Last 90 days" },
  { key: "month", label: "This month" },
  { key: "custom", label: "Custom" },
] as const;

export type RangePreset = (typeof RANGE_PRESETS)[number]["key"];

export type ResolvedRange = { preset: RangePreset; from: string; to: string; days: number; label: string };

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

const MAX_DAYS = 366 * 2;

/**
 * Resolves a preset (or custom from/to) to an inclusive IST date range, relative to `today`.
 * Invalid or reversed custom ranges fall back to the 30-day preset; overly long ranges are clamped.
 */
export function resolveRange(input: { preset?: string | null; from?: string | null; to?: string | null }, today: string): ResolvedRange {
  const preset = (RANGE_PRESETS.find((p) => p.key === input.preset)?.key ?? (input.from || input.to ? "custom" : "30d")) as RangePreset;
  const make = (p: RangePreset, from: string, to: string): ResolvedRange => ({
    preset: p,
    from,
    to,
    days: daysBetween(from, to),
    label: p === "custom" ? "Custom range" : RANGE_PRESETS.find((x) => x.key === p)!.label,
  });

  switch (preset) {
    case "7d":
      return make("7d", addDays(today, -6), today);
    case "90d":
      return make("90d", addDays(today, -89), today);
    case "month":
      return make("month", `${today.slice(0, 7)}-01`, today);
    case "custom": {
      const from = input.from ?? "";
      const to = input.to && isValidDateStr(input.to) ? input.to : today;
      if (!isValidDateStr(from) || from > to) return make("30d", addDays(today, -29), today);
      const clampedFrom = daysBetween(from, to) > MAX_DAYS ? addDays(to, -(MAX_DAYS - 1)) : from;
      return make("custom", clampedFrom, to);
    }
    default:
      return make("30d", addDays(today, -29), today);
  }
}

/** Same-length range immediately before `r`, for period-over-period comparison. */
export function previousRange(r: { from: string; to: string }) {
  const len = daysBetween(r.from, r.to);
  return { from: addDays(r.from, -len), to: addDays(r.from, -1) };
}

/** Every date string in [from, to]. */
export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}
