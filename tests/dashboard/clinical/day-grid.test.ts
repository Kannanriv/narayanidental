import { describe, expect, it } from "vitest";
import {
  GRID_HEIGHT,
  PX_PER_MIN,
  assignLanes,
  blockGeometry,
  gridRows,
  nowLineTop,
  readableOn,
  weekDates,
  weekStart,
} from "@/server/dashboard/day-grid";
import { istMinutes, istToUtc } from "@/lib/time";
import { canTransition } from "@/server/dashboard/status";

describe("day grid geometry", () => {
  it("positions a block from IST minutes", () => {
    // 10:30–11:00 IST
    const start = istMinutes(istToUtc("2026-10-25", 10 * 60 + 30));
    const end = istMinutes(istToUtc("2026-10-25", 11 * 60));
    expect(start).toBe(630);
    const g = blockGeometry(start, end);
    expect(g.top).toBe(90 * PX_PER_MIN);
    expect(g.height).toBe(30 * PX_PER_MIN);
    expect(g.visible).toBe(true);
  });

  it("clamps blocks that cross the grid edges", () => {
    const early = blockGeometry(8 * 60 + 30, 9 * 60 + 30);
    expect(early).toMatchObject({ top: 0, height: 30 * PX_PER_MIN, clippedStart: true, clippedEnd: false });
    const late = blockGeometry(20 * 60 + 45, 21 * 60 + 30);
    expect(late.clippedEnd).toBe(true);
    expect(late.top + late.height).toBe(GRID_HEIGHT);
  });

  it("hides blocks fully outside the grid and gives tiny blocks a minimum height", () => {
    expect(blockGeometry(7 * 60, 8 * 60).visible).toBe(false);
    expect(blockGeometry(600, 600).height).toBeGreaterThanOrEqual(14);
  });

  it("draws the now-line only inside clinic hours", () => {
    expect(nowLineTop(8 * 60)).toBeNull();
    expect(nowLineTop(9 * 60)).toBe(0);
    expect(nowLineTop(12 * 60)).toBe(180 * PX_PER_MIN);
    expect(nowLineTop(22 * 60)).toBeNull();
  });

  it("has 48 quarter-hour rows from 9 to 21", () => {
    const rows = gridRows();
    expect(rows).toHaveLength(48);
    expect(rows.filter((r) => r.isHour)).toHaveLength(12);
  });
});

describe("assignLanes", () => {
  it("puts non-overlapping blocks in one lane", () => {
    const m = assignLanes([
      { id: "a", startMin: 600, endMin: 630 },
      { id: "b", startMin: 630, endMin: 660 },
    ]);
    expect(m.get("a")).toEqual({ lane: 0, lanes: 1 });
    expect(m.get("b")).toEqual({ lane: 0, lanes: 1 });
  });

  it("splits overlapping blocks and reuses freed lanes within a cluster", () => {
    const m = assignLanes([
      { id: "a", startMin: 600, endMin: 690 },
      { id: "b", startMin: 610, endMin: 640 },
      { id: "c", startMin: 645, endMin: 670 },
      { id: "d", startMin: 700, endMin: 720 },
    ]);
    expect(m.get("a")).toEqual({ lane: 0, lanes: 2 });
    expect(m.get("b")).toEqual({ lane: 1, lanes: 2 });
    expect(m.get("c")).toEqual({ lane: 1, lanes: 2 });
    expect(m.get("d")).toEqual({ lane: 0, lanes: 1 });
  });
});

describe("week helpers and colours", () => {
  it("starts weeks on Monday", () => {
    expect(weekStart("2026-10-25")).toBe("2026-10-19"); // Sunday → previous Monday
    expect(weekStart("2026-10-19")).toBe("2026-10-19");
    expect(weekDates("2026-10-21")).toEqual(["2026-10-19", "2026-10-20", "2026-10-21", "2026-10-22", "2026-10-23", "2026-10-24", "2026-10-25"]);
  });

  it("picks readable text on doctor colours", () => {
    expect(readableOn("#0f766e")).toBe("#ffffff");
    expect(readableOn("#fde68a")).toBe("#1c2740");
    expect(readableOn("bad")).toBe("#ffffff");
  });

  it("guards status transitions", () => {
    expect(canTransition("REQUESTED", "CONFIRMED")).toBe(true);
    expect(canTransition("CHECKED_IN", "IN_PROGRESS")).toBe(true);
    expect(canTransition("COMPLETED", "CANCELLED")).toBe(false);
    expect(canTransition("IN_PROGRESS", "NO_SHOW")).toBe(false);
  });
});
