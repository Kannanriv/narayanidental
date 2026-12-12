import { describe, expect, it } from "vitest";
import { parseYouTubeId } from "@/server/admin/youtube";
import { csvEscape, toCsv } from "@/server/admin/csv";
import { eachDay, previousRange, resolveRange } from "@/server/admin/ranges";
import { draftLinesToPaise, paiseToRupeeInput, parseRupeesToPaise, type PaiseLine } from "@/server/admin/money";
import { computeInvoice } from "@/server/billing/calc";

describe("parseYouTubeId", () => {
  const id = "0s35QCFg7p0";
  it.each([
    [`https://www.youtube.com/watch?v=${id}`],
    [`https://youtube.com/watch?feature=share&v=${id}&t=30s`],
    [`https://m.youtube.com/watch?v=${id}`],
    [`https://youtu.be/${id}`],
    [`https://youtu.be/${id}?si=abc123`],
    [`https://www.youtube.com/shorts/${id}`],
    [`https://www.youtube.com/embed/${id}?rel=0`],
    [`https://www.youtube-nocookie.com/embed/${id}`],
    [`https://www.youtube.com/live/${id}?feature=share`],
    [`youtube.com/watch?v=${id}`],
    [id],
    [`  ${id}  `],
  ])("parses %s", (input) => {
    expect(parseYouTubeId(input)).toBe(id);
  });

  it.each([[""], ["   "], [null], ["https://vimeo.com/123456"], ["https://www.youtube.com/watch?v=short"], ["https://www.youtube.com/channel/UCabc"], ["not a url at all"], ["https://evil.com/watch?v=0s35QCFg7p0"]])(
    "rejects %s",
    (input) => {
      expect(parseYouTubeId(input)).toBeNull();
    },
  );
});

describe("csvEscape", () => {
  it("leaves plain values untouched", () => {
    expect(csvEscape("Priya Raman")).toBe("Priya Raman");
    expect(csvEscape(1500)).toBe("1500");
    expect(csvEscape(-25)).toBe("-25");
    expect(csvEscape("-25.50")).toBe("-25.50");
  });
  it("quotes commas, quotes and newlines", () => {
    expect(csvEscape("Root canal, molar")).toBe('"Root canal, molar"');
    expect(csvEscape('He said "ouch"')).toBe('"He said ""ouch"""');
    expect(csvEscape("line1\nline2")).toBe('"line1\nline2"');
    expect(csvEscape("a\r\nb")).toBe('"a\r\nb"');
  });
  it("renders empty values as empty cells", () => {
    expect(csvEscape(null)).toBe("");
    expect(csvEscape(undefined)).toBe("");
    expect(csvEscape(Number.NaN)).toBe("");
  });
  it("neutralises spreadsheet formulas", () => {
    expect(csvEscape("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvEscape("+91 98765")).toBe("'+91 98765");
    expect(csvEscape("@SUM(A1)")).toBe("'@SUM(A1)");
  });
  it("formats dates as ISO and builds documents with CRLF", () => {
    expect(csvEscape(new Date("2026-01-02T03:04:05.000Z"))).toBe("2026-01-02T03:04:05.000Z");
    expect(toCsv(["a", "b"], [["x,y", 2]])).toBe('a,b\r\n"x,y",2\r\n');
  });
});

describe("resolveRange", () => {
  const today = "2026-10-25";
  it("resolves the fixed presets inclusively", () => {
    expect(resolveRange({ preset: "7d" }, today)).toMatchObject({ from: "2026-10-19", to: today, days: 7 });
    expect(resolveRange({ preset: "30d" }, today)).toMatchObject({ from: "2026-09-26", to: today, days: 30 });
    expect(resolveRange({ preset: "90d" }, today)).toMatchObject({ from: "2026-07-28", days: 90 });
    expect(resolveRange({ preset: "month" }, today)).toMatchObject({ from: "2026-10-01", to: today, days: 25 });
  });
  it("defaults to 30 days", () => {
    expect(resolveRange({}, today)).toMatchObject({ preset: "30d", days: 30 });
    expect(resolveRange({ preset: "bogus" }, today).preset).toBe("30d");
  });
  it("accepts a valid custom range and infers custom from dates", () => {
    expect(resolveRange({ from: "2026-01-01", to: "2026-01-31" }, today)).toMatchObject({ preset: "custom", days: 31 });
  });
  it("falls back when custom is invalid or reversed", () => {
    expect(resolveRange({ preset: "custom", from: "2026-02-10", to: "2026-02-01" }, today).preset).toBe("30d");
    expect(resolveRange({ preset: "custom", from: "garbage" }, today).preset).toBe("30d");
  });
  it("clamps very long ranges", () => {
    expect(resolveRange({ preset: "custom", from: "2010-01-01", to: today }, today).days).toBe(732);
  });
  it("crosses month and year boundaries", () => {
    expect(resolveRange({ preset: "7d" }, "2026-01-03").from).toBe("2025-12-28");
    expect(previousRange({ from: "2026-10-19", to: "2026-10-25" })).toEqual({ from: "2026-10-12", to: "2026-10-18" });
    expect(eachDay("2026-02-27", "2026-03-02")).toEqual(["2026-02-27", "2026-02-28", "2026-03-01", "2026-03-02"]);
  });
});

describe("invoice line ₹ → paise", () => {
  it("parses rupee strings exactly (no float drift)", () => {
    expect(parseRupeesToPaise("1500")).toBe(150000);
    expect(parseRupeesToPaise("₹ 1,500.5")).toBe(150050);
    expect(parseRupeesToPaise("0.29")).toBe(29);
    expect(parseRupeesToPaise("1.10")).toBe(110);
    expect(parseRupeesToPaise(19.99)).toBe(1999);
    expect(parseRupeesToPaise("12.345")).toBeNull();
    expect(parseRupeesToPaise("-5")).toBeNull();
    expect(parseRupeesToPaise("")).toBeNull();
    expect(paiseToRupeeInput(150050)).toBe("1500.50");
    expect(paiseToRupeeInput(150000)).toBe("1500");
  });

  it("converts builder lines and feeds computeInvoice", () => {
    const res = draftLinesToPaise([
      { serviceId: "svc1", description: "Root canal treatment", quantity: 1, unitPriceRupees: "4500", gstPercent: 0 },
      { description: "Crown (zirconia)", quantity: "2", unitPriceRupees: "7999.50", gstPercent: "18" },
    ]);
    if ("error" in res && res.error) throw new Error(res.error);
    const { lines } = res as { lines: PaiseLine[] };
    expect(lines).toEqual([
      { serviceId: "svc1", description: "Root canal treatment", quantity: 1, unitPrice: 450000, gstPercent: 0 },
      { serviceId: null, description: "Crown (zirconia)", quantity: 2, unitPrice: 799950, gstPercent: 18 },
    ]);
    const calc = computeInvoice(lines, 50000);
    expect(calc.subtotal).toBe(450000 + 1599900);
    expect(calc.total).toBe(calc.subtotal - 50000 + calc.tax);
  });

  it("reports the first invalid line", () => {
    expect(draftLinesToPaise([])).toMatchObject({ error: "Add at least one item" });
    expect(draftLinesToPaise([{ description: "", quantity: 1, unitPriceRupees: "10", gstPercent: 0 }])).toMatchObject({ index: 0 });
    expect(draftLinesToPaise([{ description: "X", quantity: 0, unitPriceRupees: "10", gstPercent: 0 }])).toMatchObject({ index: 0 });
    expect(draftLinesToPaise([{ description: "X", quantity: 1, unitPriceRupees: "abc", gstPercent: 0 }])).toMatchObject({ index: 0 });
    expect(draftLinesToPaise([{ description: "X", quantity: 1, unitPriceRupees: "10", gstPercent: 40 }])).toMatchObject({ index: 0 });
  });
});

describe("passwordStrength", () => {
  it("enforces length, letters and digits, and rejects common words", async () => {
    const { passwordStrength } = await import("@/server/admin/password-strength");
    expect(passwordStrength("short1").ok).toBe(false);
    expect(passwordStrength("onlyletterslong").ok).toBe(false);
    expect(passwordStrength("Narayani@2026").ok).toBe(false);
    expect(passwordStrength("chair7-molar-Bright").ok).toBe(true);
    expect(passwordStrength("chair7-molar-Bright").score).toBeGreaterThanOrEqual(3);
  });
});
