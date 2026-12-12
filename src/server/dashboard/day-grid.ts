/**
 * Pure calendar geometry (no DB) — shared by the day grid, week view and tests.
 * All minutes are minutes from IST midnight.
 */

export const GRID_START_MIN = 9 * 60; // 9:00 AM
export const GRID_END_MIN = 21 * 60; // 9:00 PM
export const ROW_MINUTES = 15;
export const PX_PER_MIN = 1.6; // 15-minute row = 24px

export const GRID_HEIGHT = (GRID_END_MIN - GRID_START_MIN) * PX_PER_MIN;

export type GridOptions = { startMin?: number; endMin?: number; pxPerMin?: number };

export type BlockGeometry = {
  top: number;
  height: number;
  /** Starts before the visible grid. */
  clippedStart: boolean;
  /** Ends after the visible grid. */
  clippedEnd: boolean;
  visible: boolean;
};

/** Position of an appointment block from its IST start/end minutes, clamped to the grid. */
export function blockGeometry(startMin: number, endMin: number, opts: GridOptions = {}): BlockGeometry {
  const gs = opts.startMin ?? GRID_START_MIN;
  const ge = opts.endMin ?? GRID_END_MIN;
  const px = opts.pxPerMin ?? PX_PER_MIN;
  const end = Math.max(endMin, startMin + 5); // zero-length blocks still render
  const s = Math.max(startMin, gs);
  const e = Math.min(end, ge);
  const visible = e > s;
  return {
    top: visible ? (s - gs) * px : 0,
    height: visible ? Math.max((e - s) * px, 14) : 0,
    clippedStart: startMin < gs,
    clippedEnd: end > ge,
    visible,
  };
}

/** Y position of the "now" line, or null when outside the grid. */
export function nowLineTop(nowMin: number, opts: GridOptions = {}): number | null {
  const gs = opts.startMin ?? GRID_START_MIN;
  const ge = opts.endMin ?? GRID_END_MIN;
  if (nowMin < gs || nowMin > ge) return null;
  return (nowMin - gs) * (opts.pxPerMin ?? PX_PER_MIN);
}

/** Hour/quarter rows for the time gutter. */
export function gridRows(opts: GridOptions = {}) {
  const gs = opts.startMin ?? GRID_START_MIN;
  const ge = opts.endMin ?? GRID_END_MIN;
  const rows: { min: number; isHour: boolean }[] = [];
  for (let m = gs; m < ge; m += ROW_MINUTES) rows.push({ min: m, isHour: m % 60 === 0 });
  return rows;
}

export type LaneItem = { id: string; startMin: number; endMin: number };

/**
 * Side-by-side lanes for overlapping blocks within one column (e.g. the "Unassigned" column).
 * Returns lane index and the lane count of the item's overlap cluster.
 */
export function assignLanes<T extends LaneItem>(items: T[]): Map<string, { lane: number; lanes: number }> {
  const sorted = [...items].sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  const out = new Map<string, { lane: number; lanes: number }>();
  let cluster: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -Infinity;

  const flush = () => {
    for (const c of cluster) out.set(c.id, { lane: c.lane, lanes: laneEnds.length });
    cluster = [];
    laneEnds = [];
  };

  for (const it of sorted) {
    if (it.startMin >= clusterEnd) {
      flush();
      clusterEnd = -Infinity;
    }
    let lane = laneEnds.findIndex((end) => end <= it.startMin);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(it.endMin);
    } else laneEnds[lane] = it.endMin;
    cluster.push({ id: it.id, lane });
    clusterEnd = Math.max(clusterEnd, it.endMin);
  }
  flush();
  return out;
}

/** Monday of the IST week containing `dateStr` ("YYYY-MM-DD"). */
export function weekStart(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = dt.getUTCDay(); // 0 Sun
  const diff = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt.toISOString().slice(0, 10);
}

/** Seven "YYYY-MM-DD" strings from Monday. */
export function weekDates(dateStr: string): string[] {
  const start = weekStart(dateStr);
  const [y, m, d] = start.split("-").map(Number);
  return Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10));
}

/** Readable text colour on top of a doctor's hex colour. */
export function readableOn(hex: string): "#ffffff" | "#0f2a33" {
  const h = hex.replace("#", "");
  if (!/^[0-9a-f]{6}$/i.test(h)) return "#ffffff";
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.4 ? "#0f2a33" : "#ffffff";
}
