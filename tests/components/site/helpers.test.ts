import { describe, expect, it } from "vitest";
import { parseBlogContent, readingMinutes } from "@/server/site/blog";
import { formatAverage, ratingSummary } from "@/server/site/ratings";
import { daysInLabel, hoursForWeekday, intlDigits, openingHoursSpec, parseTimeRange } from "@/server/site/hours";
import { buildIcs, foldLine, icsDate, icsEscape } from "@/components/booking/ics";

describe("parseBlogContent", () => {
  it("splits paragraphs on blank lines and joins soft line breaks", () => {
    expect(parseBlogContent("First line\ncontinues here.\n\nSecond para.")).toEqual([
      { type: "p", text: "First line continues here." },
      { type: "p", text: "Second para." },
    ]);
  });

  it("parses headings and bullet lists, including lists directly under a heading", () => {
    const blocks = parseBlogContent("## Why it hurts\n- Deep decay\n- Cracked tooth\n\n### Next\nCall us.\r\n\r\n* one");
    expect(blocks).toEqual([
      { type: "h2", text: "Why it hurts" },
      { type: "ul", items: ["Deep decay", "Cracked tooth"] },
      { type: "h3", text: "Next" },
      { type: "p", text: "Call us." },
      { type: "ul", items: ["one"] },
    ]);
  });

  it("ignores empty content and stray whitespace", () => {
    expect(parseBlogContent("   \n\n  ")).toEqual([]);
  });

  it("estimates reading time with a one-minute floor", () => {
    expect(readingMinutes("a few words")).toBe(1);
    expect(readingMinutes(Array(600).fill("word").join(" "))).toBe(3);
  });
});

describe("ratingSummary", () => {
  it("computes average, count and a 5→1 distribution", () => {
    const s = ratingSummary([
      { rating: 5, count: 8 },
      { rating: 4, count: 2 },
    ]);
    expect(s.count).toBe(10);
    expect(s.average).toBe(4.8);
    expect(s.distribution.map((d) => d.stars)).toEqual([5, 4, 3, 2, 1]);
    expect(s.distribution[0]).toEqual({ stars: 5, count: 8, percent: 80 });
    expect(s.distribution[4]).toEqual({ stars: 1, count: 0, percent: 0 });
    expect(formatAverage(s)).toBe("4.8");
  });

  it("handles no reviews and ignores invalid ratings", () => {
    const s = ratingSummary([{ rating: 7, count: 3 }, { rating: 0, count: 1 }]);
    expect(s).toMatchObject({ average: 0, count: 0 });
    expect(s.distribution.every((d) => d.percent === 0)).toBe(true);
    expect(formatAverage(s)).toBe("");
  });

  it("merges duplicate rating rows", () => {
    expect(ratingSummary([{ rating: 3, count: 1 }, { rating: 3, count: 1 }]).distribution[2].count).toBe(2);
  });
});

describe("opening hours", () => {
  it("expands day ranges and lists", () => {
    expect(daysInLabel("Mon – Sat")).toEqual([1, 2, 3, 4, 5, 6]);
    expect(daysInLabel("Monday to Friday")).toEqual([1, 2, 3, 4, 5]);
    expect(daysInLabel("Sun")).toEqual([0]);
    expect(daysInLabel("Tue, Thu")).toEqual([2, 4]);
    expect(daysInLabel("Fri - Mon")).toEqual([0, 1, 5, 6]);
    expect(daysInLabel("Daily")).toHaveLength(7);
  });

  it("finds today's hours and joins split sessions", () => {
    const hours = [
      { day: "Mon – Sat", time: "9:30 AM – 1:30 PM" },
      { day: "Mon – Sat", time: "4:30 PM – 8:30 PM" },
      { day: "Sun", time: "10:00 AM – 1:00 PM" },
    ];
    expect(hoursForWeekday(hours, 3)).toBe("9:30 AM – 1:30 PM, 4:30 PM – 8:30 PM");
    expect(hoursForWeekday(hours, 0)).toBe("10:00 AM – 1:00 PM");
    expect(hoursForWeekday([{ day: "Mon", time: "x" }], 2)).toBeNull();
  });

  it("parses time ranges into schema.org opening hours", () => {
    expect(parseTimeRange("9:30 AM – 1:30 PM")).toEqual({ opens: "09:30", closes: "13:30" });
    expect(parseTimeRange("12 PM - 8 PM")).toEqual({ opens: "12:00", closes: "20:00" });
    expect(parseTimeRange("Closed")).toBeNull();
    const spec = openingHoursSpec([{ day: "Mon – Sat", time: "9:30 AM – 1:30 PM & 4:30 PM – 8:30 PM" }, { day: "Sun", time: "Closed" }]);
    expect(spec).toHaveLength(2);
    expect(spec[1]).toMatchObject({ dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], opens: "16:30", closes: "20:30" });
  });

  it("formats phone numbers for tel and WhatsApp links", () => {
    expect(intlDigits("+91 98765 43210")).toBe("919876543210");
    expect(intlDigits("98765 43210")).toBe("919876543210");
    expect(intlDigits("09876543210")).toBe("919876543210");
  });
});

describe("buildIcs", () => {
  it("formats UTC timestamps and escapes text", () => {
    expect(icsDate(new Date("2026-10-26T04:30:00.000Z"))).toBe("20261026T043000Z");
    expect(icsEscape("Root canal; tooth 36, upper\nleft")).toBe("Root canal\\; tooth 36\\, upper\\nleft");
  });

  it("folds long lines at 75 characters", () => {
    const folded = foldLine("X".repeat(160));
    const parts = folded.split("\r\n");
    expect(parts[0]).toHaveLength(75);
    expect(parts.slice(1).every((p) => p.startsWith(" ") && p.length <= 75)).toBe(true);
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join("")).toBe("X".repeat(160));
  });

  it("produces a valid VEVENT with CRLF line endings", () => {
    const ics = buildIcs({
      uid: "APT-000123@narayanidental.in",
      title: "Dental appointment, Narayani Dental Clinic",
      start: new Date("2026-10-26T04:30:00.000Z"),
      end: new Date("2026-10-26T05:00:00.000Z"),
      location: "Opposite Sabhari Eye Hospital, Hosur",
      now: new Date("2026-10-25T00:00:00.000Z"),
    });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART:20261026T043000Z\r\n");
    expect(ics).toContain("DTEND:20261026T050000Z\r\n");
    expect(ics).toContain("DTSTAMP:20261025T000000Z\r\n");
    expect(ics).toContain("SUMMARY:Dental appointment\\, Narayani Dental Clinic");
    expect(ics).toContain("LOCATION:Opposite Sabhari Eye Hospital\\, Hosur");
    expect(ics.split("\r\n").filter((l) => l === "BEGIN:VEVENT")).toHaveLength(1);
  });
});
