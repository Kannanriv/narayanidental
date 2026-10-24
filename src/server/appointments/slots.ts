import { istToUtc } from "@/lib/time";

/**
 * Pure slot-availability engine (no DB access) so it can be unit tested.
 * All "minutes" are minutes from IST midnight on the given date.
 */
export type ScheduleWindow = { startMin: number; endMin: number; slotMinutes: number };
export type BusyRange = { start: Date; end: Date };
export type Slot = { startMin: number; start: Date; end: Date };

export type SlotInput = {
  dateStr: string; // "YYYY-MM-DD" IST
  windows: ScheduleWindow[]; // doctor's schedule windows for this weekday
  busy: BusyRange[]; // existing appointments for this doctor
  durationMins: number;
  now?: Date;
  minLeadMins?: number; // can't book closer than this to now
  blocked?: boolean; // holiday or leave
};

export function computeSlots({ dateStr, windows, busy, durationMins, now = new Date(), minLeadMins = 30, blocked }: SlotInput): Slot[] {
  if (blocked || durationMins <= 0) return [];
  const earliest = now.getTime() + minLeadMins * 60_000;
  const slots: Slot[] = [];
  const seen = new Set<number>();

  for (const w of [...windows].sort((a, b) => a.startMin - b.startMin)) {
    const step = Math.max(5, w.slotMinutes);
    for (let m = w.startMin; m + durationMins <= w.endMin; m += step) {
      if (seen.has(m)) continue;
      const start = istToUtc(dateStr, m);
      const end = istToUtc(dateStr, m + durationMins);
      if (start.getTime() < earliest) continue;
      const clash = busy.some((b) => start < b.end && end > b.start);
      if (clash) continue;
      seen.add(m);
      slots.push({ startMin: m, start, end });
    }
  }
  return slots.sort((a, b) => a.startMin - b.startMin);
}

export function overlaps(a: BusyRange, b: BusyRange) {
  return a.start < b.end && a.end > b.start;
}

/** Group slot start minutes into Morning / Afternoon / Evening for the booking UI. */
export function groupSlots<T extends { startMin: number }>(slots: T[]) {
  return [
    { label: "Morning", items: slots.filter((s) => s.startMin < 12 * 60) },
    { label: "Afternoon", items: slots.filter((s) => s.startMin >= 12 * 60 && s.startMin < 17 * 60) },
    { label: "Evening", items: slots.filter((s) => s.startMin >= 17 * 60) },
  ].filter((g) => g.items.length > 0);
}
