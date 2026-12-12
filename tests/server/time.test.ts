import { describe, expect, it } from "vitest";
import { addDays, hhmmToMinutes, istDateStr, istDayRange, istMinutes, istToUtc, minutesToHHMM, minutesToLabel, weekdayOf } from "@/lib/time";

describe("istToUtc", () => {
  it("converts IST date + minutes to UTC", () => {
    expect(istToUtc("2026-11-02", 570).toISOString()).toBe("2026-11-02T04:00:00.000Z");
    expect(istToUtc("2026-11-02").toISOString()).toBe("2026-11-01T18:30:00.000Z"); // IST midnight
    expect(istToUtc("2026-11-02", 23 * 60 + 59).toISOString()).toBe("2026-11-02T18:29:00.000Z");
  });
  it("crosses year boundaries", () => {
    expect(istToUtc("2027-01-01", 0).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });
});

describe("istDateStr", () => {
  it("rolls over at IST midnight (18:30 UTC)", () => {
    expect(istDateStr(new Date("2026-11-01T18:29:59.999Z"))).toBe("2026-11-01");
    expect(istDateStr(new Date("2026-11-01T18:30:00.000Z"))).toBe("2026-11-02");
  });
  it("is the IST date across New Year", () => {
    expect(istDateStr(new Date("2026-12-31T19:00:00Z"))).toBe("2027-01-01");
  });
  it("round-trips with istToUtc", () => {
    expect(istDateStr(istToUtc("2026-03-15", 0))).toBe("2026-03-15");
    expect(istDateStr(istToUtc("2026-03-15", 1439))).toBe("2026-03-15");
  });
});

describe("istMinutes / istDayRange", () => {
  it("returns minutes from IST midnight", () => {
    expect(istMinutes(new Date("2026-11-02T04:00:00Z"))).toBe(570);
  });
  it("covers a full 24h IST day", () => {
    const { start, end } = istDayRange("2026-11-02");
    expect(start.toISOString()).toBe("2026-11-01T18:30:00.000Z");
    expect(end.toISOString()).toBe("2026-11-02T18:30:00.000Z");
  });
});

describe("weekdayOf", () => {
  it("returns 0=Sunday … 6=Saturday", () => {
    expect(weekdayOf("2026-10-25")).toBe(0);
    expect(weekdayOf("2026-11-02")).toBe(1);
    expect(weekdayOf("2024-02-29")).toBe(4);
    expect(weekdayOf("2026-10-31")).toBe(6);
  });
});

describe("addDays", () => {
  it("crosses month, leap-day and year boundaries", () => {
    expect(addDays("2026-10-31", 1)).toBe("2026-11-01");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2026-01-15", 30)).toBe("2026-02-14");
    expect(addDays("2026-05-05", 0)).toBe("2026-05-05");
  });
});

describe("minutesToLabel", () => {
  it("formats 12-hour labels", () => {
    expect(minutesToLabel(0)).toBe("12:00 AM");
    expect(minutesToLabel(570)).toBe("9:30 AM");
    expect(minutesToLabel(719)).toBe("11:59 AM");
    expect(minutesToLabel(720)).toBe("12:00 PM");
    expect(minutesToLabel(765)).toBe("12:45 PM");
    expect(minutesToLabel(990)).toBe("4:30 PM");
    expect(minutesToLabel(1439)).toBe("11:59 PM");
  });
});

describe("hhmmToMinutes / minutesToHHMM", () => {
  it("parses HH:MM", () => {
    expect(hhmmToMinutes("00:00")).toBe(0);
    expect(hhmmToMinutes("09:30")).toBe(570);
    expect(hhmmToMinutes("20:30")).toBe(1230);
    expect(hhmmToMinutes("9")).toBe(540);
  });
  it("round-trips", () => {
    for (const s of ["00:00", "09:05", "13:30", "23:59"]) expect(minutesToHHMM(hhmmToMinutes(s))).toBe(s);
  });
});
