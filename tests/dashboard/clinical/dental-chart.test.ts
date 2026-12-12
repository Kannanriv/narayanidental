import { describe, expect, it } from "vitest";
import {
  FDI_LAYOUT,
  chartRows,
  conditionSummary,
  historyByTooth,
  isValidTooth,
  latestConditionByTooth,
  toothKind,
  toothName,
} from "@/server/clinical/dental-chart";

describe("FDI layout", () => {
  it("lays out the adult arches facing the patient", () => {
    expect(FDI_LAYOUT.adult.upper.right).toEqual([18, 17, 16, 15, 14, 13, 12, 11]);
    expect(FDI_LAYOUT.adult.upper.left).toEqual([21, 22, 23, 24, 25, 26, 27, 28]);
    expect(FDI_LAYOUT.adult.lower.right).toEqual([48, 47, 46, 45, 44, 43, 42, 41]);
    expect(FDI_LAYOUT.adult.lower.left).toEqual([31, 32, 33, 34, 35, 36, 37, 38]);
  });

  it("lays out the primary arches", () => {
    expect(chartRows("primary").upper).toEqual([55, 54, 53, 52, 51, 61, 62, 63, 64, 65]);
    expect(chartRows("primary").lower).toEqual([85, 84, 83, 82, 81, 71, 72, 73, 74, 75]);
  });

  it("has 32 adult and 20 primary teeth, all valid and unique", () => {
    const adult = [...chartRows("adult").upper, ...chartRows("adult").lower];
    const primary = [...chartRows("primary").upper, ...chartRows("primary").lower];
    expect(new Set(adult).size).toBe(32);
    expect(new Set(primary).size).toBe(20);
    expect([...adult, ...primary].every(isValidTooth)).toBe(true);
  });

  it("rejects invalid tooth numbers", () => {
    for (const t of [0, 10, 19, 29, 49, 56, 66, 90, 11.5]) expect(isValidTooth(t)).toBe(false);
  });

  it("names teeth", () => {
    expect(toothName(16)).toBe("Upper right first molar");
    expect(toothName(31)).toBe("Lower left central incisor");
    expect(toothName(73)).toBe("Lower left primary canine");
    expect(toothKind(13)).toBe("canine");
    expect(toothKind(24)).toBe("premolar");
    expect(toothKind(84)).toBe("molar");
  });
});

describe("latestConditionByTooth", () => {
  const recs = [
    { id: "a", tooth: 16, condition: "Caries", createdAt: new Date("2026-01-01T05:00:00Z") },
    { id: "b", tooth: 16, condition: "RCT", createdAt: new Date("2026-03-01T05:00:00Z") },
    { id: "c", tooth: 16, condition: "Crown", createdAt: new Date("2026-04-01T05:00:00Z"), deletedAt: new Date() },
    { id: "d", tooth: 21, condition: "Filled", createdAt: "2026-02-01T05:00:00Z" },
    { id: "e", tooth: 36, condition: "Healthy", createdAt: "2026-02-01T05:00:00Z" },
  ];

  it("keeps the newest non-deleted record per tooth", () => {
    const m = latestConditionByTooth(recs);
    expect(m.get(16)?.id).toBe("b");
    expect(m.get(21)?.condition).toBe("Filled");
    expect(m.has(11)).toBe(false);
  });

  it("is order independent", () => {
    expect(latestConditionByTooth([...recs].reverse()).get(16)?.id).toBe("b");
  });

  it("breaks createdAt ties by input order (later wins)", () => {
    const t = new Date("2026-05-05T00:00:00Z");
    const m = latestConditionByTooth([
      { id: "x", tooth: 11, condition: "Caries", createdAt: t },
      { id: "y", tooth: 11, condition: "Filled", createdAt: t },
    ]);
    expect(m.get(11)?.id).toBe("y");
  });

  it("builds history newest first and a summary that skips healthy teeth", () => {
    expect(historyByTooth(recs).get(16)?.map((r) => r.id)).toEqual(["b", "a"]);
    expect(conditionSummary(latestConditionByTooth(recs))).toEqual([
      { condition: "Filled", count: 1 },
      { condition: "RCT", count: 1 },
    ]);
  });
});
