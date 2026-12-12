import { describe, expect, it } from "vitest";
import { computeSlots, groupSlots, overlaps, type ScheduleWindow } from "@/server/appointments/slots";

const DATE = "2026-11-02"; // Monday
// Far in the past so lead time never interferes unless a test sets `now`.
const PAST = new Date("2026-01-01T00:00:00Z");
const win = (startMin: number, endMin: number, slotMinutes = 30): ScheduleWindow => ({ startMin, endMin, slotMinutes });
const starts = (s: { startMin: number }[]) => s.map((x) => x.startMin);

describe("computeSlots", () => {
  it("converts IST minutes to UTC (09:30 IST on 2026-11-02 = 04:00Z)", () => {
    const [first] = computeSlots({ dateStr: DATE, windows: [win(570, 600)], busy: [], durationMins: 30, now: PAST });
    expect(first.startMin).toBe(570);
    expect(first.start.toISOString()).toBe("2026-11-02T04:00:00.000Z");
    expect(first.end.toISOString()).toBe("2026-11-02T04:30:00.000Z");
  });

  it("includes a slot ending exactly at the window end and excludes one that would overrun", () => {
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 690)], busy: [], durationMins: 30, now: PAST });
    expect(starts(slots)).toEqual([570, 600, 630, 660]);
    expect(slots.at(-1)!.end.toISOString()).toBe(new Date(Date.UTC(2026, 10, 2, 6, 0)).toISOString()); // 11:30 IST
  });

  it("returns nothing when the window is shorter than the duration", () => {
    expect(computeSlots({ dateStr: DATE, windows: [win(570, 590)], busy: [], durationMins: 30, now: PAST })).toEqual([]);
  });

  it("steps by slotMinutes even when the duration is longer than the step", () => {
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 660, 15)], busy: [], durationMins: 45, now: PAST });
    expect(starts(slots)).toEqual([570, 585, 600, 615]);
    expect(slots.every((s) => s.end.getTime() - s.start.getTime() === 45 * 60_000)).toBe(true);
  });

  it("removes slots that overlap busy ranges but keeps back-to-back slots", () => {
    // busy 10:00–10:30 IST
    const busy = [{ start: new Date("2026-11-02T04:30:00Z"), end: new Date("2026-11-02T05:00:00Z") }];
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 660)], busy, durationMins: 30, now: PAST });
    expect(starts(slots)).toEqual([570, 630]); // 09:30 ends at 10:00 (touching), 10:30 starts at busy end
  });

  it("removes slots that partially overlap a busy range", () => {
    // busy 10:15–10:20 IST — overlaps the 10:00 slot only
    const busy = [{ start: new Date("2026-11-02T04:45:00Z"), end: new Date("2026-11-02T04:50:00Z") }];
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 660)], busy, durationMins: 30, now: PAST });
    expect(starts(slots)).toEqual([570, 630]);
  });

  it("long duration is blocked by a busy range anywhere inside it", () => {
    const busy = [{ start: new Date("2026-11-02T05:15:00Z"), end: new Date("2026-11-02T05:30:00Z") }]; // 10:45–11:00 IST
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 720, 30)], busy, durationMins: 60, now: PAST });
    expect(starts(slots)).toEqual([570, 660]); // 10:00 and 10:30 starts both cover 10:45
  });

  it("applies the minimum lead time (default 30 min)", () => {
    const now = new Date("2026-11-02T04:10:00Z"); // 09:40 IST → earliest 10:10 IST
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 690)], busy: [], durationMins: 30, now });
    expect(starts(slots)).toEqual([630, 660]);
  });

  it("a slot exactly at now + lead time is allowed", () => {
    const now = new Date("2026-11-02T04:00:00Z"); // 09:30 IST; earliest = 10:00 IST
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 660)], busy: [], durationMins: 30, now, minLeadMins: 30 });
    expect(starts(slots)).toEqual([600, 630]);
  });

  it("respects a custom minLeadMins of 0", () => {
    const now = new Date("2026-11-02T04:00:00Z");
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 630)], busy: [], durationMins: 30, now, minLeadMins: 0 });
    expect(starts(slots)).toEqual([570, 600]);
  });

  it("returns nothing on blocked days or for non-positive durations", () => {
    expect(computeSlots({ dateStr: DATE, windows: [win(570, 690)], busy: [], durationMins: 30, now: PAST, blocked: true })).toEqual([]);
    expect(computeSlots({ dateStr: DATE, windows: [win(570, 690)], busy: [], durationMins: 0, now: PAST })).toEqual([]);
  });

  it("handles multiple unsorted windows and returns sorted slots", () => {
    const slots = computeSlots({
      dateStr: DATE,
      windows: [win(990, 1050), win(570, 630)], // 4:30 PM–5:30 PM listed before 9:30–10:30 AM
      busy: [],
      durationMins: 30,
      now: PAST,
    });
    expect(starts(slots)).toEqual([570, 600, 990, 1020]);
    expect(slots[2].start.toISOString()).toBe("2026-11-02T11:00:00.000Z"); // 16:30 IST
  });

  it("does not duplicate starts when windows overlap", () => {
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 660), win(600, 690)], busy: [], durationMins: 30, now: PAST });
    expect(starts(slots)).toEqual([570, 600, 630, 660]);
  });

  it("slot minutes below 5 are clamped to a 5-minute step", () => {
    const slots = computeSlots({ dateStr: DATE, windows: [win(570, 590, 0)], busy: [], durationMins: 10, now: PAST });
    expect(starts(slots)).toEqual([570, 575, 580]);
  });
});

describe("overlaps", () => {
  const r = (a: string, b: string) => ({ start: new Date(a), end: new Date(b) });
  it("is exclusive at the edges", () => {
    expect(overlaps(r("2026-01-01T10:00Z", "2026-01-01T11:00Z"), r("2026-01-01T11:00Z", "2026-01-01T12:00Z"))).toBe(false);
    expect(overlaps(r("2026-01-01T10:00Z", "2026-01-01T11:01Z"), r("2026-01-01T11:00Z", "2026-01-01T12:00Z"))).toBe(true);
  });
});

describe("groupSlots", () => {
  it("buckets by IST time of day and drops empty groups", () => {
    const groups = groupSlots([{ startMin: 570 }, { startMin: 719 }, { startMin: 720 }, { startMin: 1019 }, { startMin: 1020 }]);
    expect(groups.map((g) => [g.label, starts(g.items)])).toEqual([
      ["Morning", [570, 719]],
      ["Afternoon", [720, 1019]],
      ["Evening", [1020]],
    ]);
  });

  it("omits empty groups", () => {
    expect(groupSlots([{ startMin: 1100 }]).map((g) => g.label)).toEqual(["Evening"]);
    expect(groupSlots([])).toEqual([]);
  });
});
