/**
 * Pure dental-chart helpers (no DB, no server-only imports) — safe for client components and unit tests.
 * Teeth use FDI two-digit notation: quadrant (1–4 permanent, 5–8 primary) + position from the midline.
 */

export type Dentition = "adult" | "primary";

/** Chart rows as seen facing the patient: patient's right is on the viewer's left. */
export type ChartLayout = {
  upper: { right: number[]; left: number[] };
  lower: { right: number[]; left: number[] };
};

const range = (quadrant: number, count: number, fromMidline: boolean) => {
  const out = Array.from({ length: count }, (_, i) => quadrant * 10 + i + 1);
  return fromMidline ? out : out.reverse();
};

export const FDI_LAYOUT: Record<Dentition, ChartLayout> = {
  adult: {
    upper: { right: range(1, 8, false), left: range(2, 8, true) }, // 18→11 | 21→28
    lower: { right: range(4, 8, false), left: range(3, 8, true) }, // 48→41 | 31→38
  },
  primary: {
    upper: { right: range(5, 5, false), left: range(6, 5, true) }, // 55→51 | 61→65
    lower: { right: range(8, 5, false), left: range(7, 5, true) }, // 85→81 | 71→75
  },
};

export function chartRows(dentition: Dentition) {
  const l = FDI_LAYOUT[dentition];
  return { upper: [...l.upper.right, ...l.upper.left], lower: [...l.lower.right, ...l.lower.left] };
}

export function isValidTooth(tooth: number): boolean {
  if (!Number.isInteger(tooth)) return false;
  const q = Math.floor(tooth / 10);
  const p = tooth % 10;
  if (q >= 1 && q <= 4) return p >= 1 && p <= 8;
  if (q >= 5 && q <= 8) return p >= 1 && p <= 5;
  return false;
}

export function dentitionOf(tooth: number): Dentition {
  return Math.floor(tooth / 10) >= 5 ? "primary" : "adult";
}

const ADULT_NAMES = ["central incisor", "lateral incisor", "canine", "first premolar", "second premolar", "first molar", "second molar", "third molar"];
const PRIMARY_NAMES = ["central incisor", "lateral incisor", "canine", "first molar", "second molar"];

/** "Upper right first molar" for 16; "Lower left primary canine" for 73. */
export function toothName(tooth: number): string {
  if (!isValidTooth(tooth)) return `Tooth ${tooth}`;
  const q = Math.floor(tooth / 10);
  const p = tooth % 10;
  const primary = q >= 5;
  const qq = primary ? q - 4 : q;
  const jaw = qq <= 2 ? "Upper" : "Lower";
  const side = qq === 1 || qq === 4 ? "right" : "left";
  const name = (primary ? PRIMARY_NAMES : ADULT_NAMES)[p - 1];
  return `${jaw} ${side} ${primary ? "primary " : ""}${name}`;
}

/** Molars and premolars are drawn wider than anterior teeth. */
export function toothKind(tooth: number): "incisor" | "canine" | "premolar" | "molar" {
  const p = tooth % 10;
  const primary = Math.floor(tooth / 10) >= 5;
  if (p <= 2) return "incisor";
  if (p === 3) return "canine";
  if (primary) return "molar";
  return p <= 5 ? "premolar" : "molar";
}

export const TOOTH_CONDITIONS = ["Healthy", "Caries", "Filled", "RCT", "Crown", "Implant", "Missing", "Fractured", "Mobile", "Bridge"] as const;
export type ToothCondition = (typeof TOOTH_CONDITIONS)[number];

/** Fill/stroke per condition. Text labels always accompany colour (legend + tooth tooltip). */
export const CONDITION_STYLE: Record<ToothCondition, { fill: string; stroke: string; label: string; pattern?: "hatch" | "cross" }> = {
  Healthy: { fill: "#ffffff", stroke: "#9fb5b1", label: "Healthy" },
  Caries: { fill: "#fde2dc", stroke: "#b42318", label: "Caries" },
  Filled: { fill: "#dbeafe", stroke: "#1d4ed8", label: "Filled" },
  RCT: { fill: "#f6e3c4", stroke: "#a15c07", label: "Root canal" },
  Crown: { fill: "#fbefd0", stroke: "#b7791f", label: "Crown" },
  Implant: { fill: "#dff1ec", stroke: "#12715b", label: "Implant" },
  Missing: { fill: "#eef2f1", stroke: "#9aa9a6", label: "Missing", pattern: "cross" },
  Fractured: { fill: "#ffe4e1", stroke: "#9f1d14", label: "Fractured", pattern: "hatch" },
  Mobile: { fill: "#fff4d6", stroke: "#8a5a00", label: "Mobile" },
  Bridge: { fill: "#e8e4f8", stroke: "#5b45b0", label: "Bridge" },
};

export function isToothCondition(v: string): v is ToothCondition {
  return (TOOTH_CONDITIONS as readonly string[]).includes(v);
}

export type ToothRecordLike = { id: string; tooth: number; condition: string; createdAt: Date | string; deletedAt?: Date | string | null };

/** Latest (non-deleted) record per tooth. Ties on createdAt keep the later item in input order. */
export function latestConditionByTooth<T extends ToothRecordLike>(records: T[]): Map<number, T> {
  const out = new Map<number, T>();
  for (const r of records) {
    if (r.deletedAt) continue;
    const prev = out.get(r.tooth);
    if (!prev || new Date(r.createdAt).getTime() >= new Date(prev.createdAt).getTime()) out.set(r.tooth, r);
  }
  return out;
}

/** Records grouped per tooth, newest first. */
export function historyByTooth<T extends ToothRecordLike>(records: T[]): Map<number, T[]> {
  const out = new Map<number, T[]>();
  for (const r of records) {
    if (r.deletedAt) continue;
    const list = out.get(r.tooth) ?? [];
    list.push(r);
    out.set(r.tooth, list);
  }
  for (const list of out.values()) list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return out;
}

/** Counts of current conditions (excluding Healthy) for the chart summary. */
export function conditionSummary(latest: Map<number, { condition: string }>) {
  const counts = new Map<string, number>();
  for (const r of latest.values()) {
    if (r.condition === "Healthy") continue;
    counts.set(r.condition, (counts.get(r.condition) ?? 0) + 1);
  }
  return TOOTH_CONDITIONS.filter((c) => counts.has(c)).map((c) => ({ condition: c, count: counts.get(c)! }));
}
