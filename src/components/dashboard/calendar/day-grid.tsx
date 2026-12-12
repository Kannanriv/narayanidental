import Link from "next/link";
import { CalendarPlus } from "lucide-react";
import { APPOINTMENT_STATUS } from "@/components/ui/badge";
import { minutesToLabel } from "@/lib/time";
import { cn } from "@/lib/utils";
import { GRID_END_MIN, GRID_HEIGHT, GRID_START_MIN, PX_PER_MIN, ROW_MINUTES, assignLanes, blockGeometry, readableOn } from "@/server/dashboard/day-grid";
import { GridScroller, NowLine } from "./grid-scroller";
import type { CalItem } from "./items";
import { tint } from "./url";

export type GridColumn = {
  key: string;
  label: string;
  sublabel?: string;
  color?: string;
  /** Working windows (IST minutes). Undefined = no shading (chairs). Empty = off all day. */
  windows?: { startMin: number; endMin: number }[];
  offReason?: string;
  items: CalItem[];
};

const GUTTER = 64;
const HEADER = 52;
const ROW_PX = ROW_MINUTES * PX_PER_MIN;
const HOUR_PX = 60 * PX_PER_MIN;

const gridLines = {
  backgroundImage: `repeating-linear-gradient(to bottom, transparent 0, transparent ${HOUR_PX - 1}px, #dbe5e2 ${HOUR_PX - 1}px, #dbe5e2 ${HOUR_PX}px), repeating-linear-gradient(to bottom, transparent 0, transparent ${ROW_PX - 1}px, #eef3f1 ${ROW_PX - 1}px, #eef3f1 ${ROW_PX}px)`,
};

/** Shaded ranges outside the doctor's working windows. */
function offRanges(windows: { startMin: number; endMin: number }[]) {
  const sorted = [...windows].sort((a, b) => a.startMin - b.startMin);
  const out: { s: number; e: number }[] = [];
  let cur = GRID_START_MIN;
  for (const w of sorted) {
    if (w.startMin > cur) out.push({ s: cur, e: Math.min(w.startMin, GRID_END_MIN) });
    cur = Math.max(cur, w.endMin);
  }
  if (cur < GRID_END_MIN) out.push({ s: cur, e: GRID_END_MIN });
  return out.filter((r) => r.e > r.s);
}

export function DayGrid({ columns, isToday, nowMin, newHref }: { columns: GridColumn[]; isToday: boolean; nowMin: number; newHref: string }) {
  const hours = Array.from({ length: (GRID_END_MIN - GRID_START_MIN) / 60 }, (_, i) => GRID_START_MIN + i * 60);
  const first = columns.flatMap((c) => c.items).reduce<number | null>((m, i) => (m === null || i.startMin < m ? i.startMin : m), null);
  const focus = isToday ? nowMin : first;
  const minWidth = GUTTER + columns.length * 176;

  return (
    <GridScroller focusMin={focus} headerHeight={HEADER}>
      <div className="relative" style={{ minWidth }}>
        {/* Column headers */}
        <div className="sticky top-0 z-30 flex border-b border-line bg-white/95 backdrop-blur" style={{ height: HEADER }}>
          <div className="sticky left-0 z-10 shrink-0 bg-white" style={{ width: GUTTER }} />
          {columns.map((c) => (
            <div key={c.key} className="flex min-w-[11rem] flex-1 items-center gap-2 border-l border-line px-3">
              {c.color && <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: c.color }} />}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{c.label}</p>
                <p className="truncate text-xs text-muted tabular">
                  {c.offReason ?? `${c.items.length} ${c.items.length === 1 ? "appointment" : "appointments"}`}
                  {c.sublabel ? `, ${c.sublabel}` : ""}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="relative flex" style={{ height: GRID_HEIGHT }}>
          {/* Time gutter */}
          <div className="sticky left-0 z-20 shrink-0 border-r border-line bg-white" style={{ width: GUTTER }}>
            {hours.map((m) => (
              <span key={m} className="absolute right-2 -translate-y-1/2 text-[0.7rem] font-medium text-muted tabular first:translate-y-0.5" style={{ top: (m - GRID_START_MIN) * PX_PER_MIN }}>
                {minutesToLabel(m).replace(":00", "")}
              </span>
            ))}
          </div>

          {columns.map((c) => {
            const lanes = assignLanes(c.items);
            return (
              <div key={c.key} className="relative min-w-[11rem] flex-1 border-l border-line" style={gridLines}>
                {c.windows &&
                  offRanges(c.windows).map((r) => (
                    <div
                      key={r.s}
                      aria-hidden
                      className="absolute inset-x-0 bg-[repeating-linear-gradient(135deg,#f1f6f4_0,#f1f6f4_6px,#e9f0ee_6px,#e9f0ee_12px)] opacity-80"
                      style={{ top: (r.s - GRID_START_MIN) * PX_PER_MIN, height: (r.e - r.s) * PX_PER_MIN }}
                    />
                  ))}
                {c.items.map((it) => {
                  const g = blockGeometry(it.startMin, it.endMin);
                  if (!g.visible) return null;
                  const l = lanes.get(it.id) ?? { lane: 0, lanes: 1 };
                  return <Block key={it.id} item={it} top={g.top} height={g.height} lane={l.lane} lanes={l.lanes} />;
                })}
              </div>
            );
          })}

          {isToday && <NowLine initialMin={nowMin} gutter={GUTTER} />}
        </div>
      </div>
      {columns.every((c) => c.items.length === 0) && (
        <div className="pointer-events-none sticky bottom-4 left-0 flex justify-center">
          <Link href={newHref} className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-peacock shadow-lift ring-1 ring-line hover:bg-mist-2">
            <CalendarPlus className="size-4" aria-hidden />
            No appointments on this day. Book one
          </Link>
        </div>
      )}
    </GridScroller>
  );
}

function Block({ item, top, height, lane, lanes }: { item: CalItem; top: number; height: number; lane: number; lanes: number }) {
  const s = item.status;
  const solid = s === "IN_PROGRESS";
  const compact = height < 40;
  const style = {
    top: top + 1,
    height: height - 2,
    left: `calc(${(lane / lanes) * 100}% + 3px)`,
    width: `calc(${100 / lanes}% - 6px)`,
    background: solid ? item.color : s === "NO_SHOW" || s === "REQUESTED" ? "#ffffff" : tint(item.color, "1c"),
    borderLeftColor: item.color,
    color: solid ? readableOn(item.color) : undefined,
  };
  const label = `${item.timeLabel}, ${item.patient}, ${item.service}, ${APPOINTMENT_STATUS[s]?.label ?? s}${item.token ? `, token ${item.token}` : ""}`;
  return (
    <Link
      href={`/admin/appointments/${item.id}`}
      aria-label={label}
      title={label}
      className={cn(
        "group absolute z-10 overflow-hidden rounded-md border-l-[3px] px-2 text-left text-xs leading-tight shadow-[0_1px_0_rgb(15_42_51/0.06)] transition-[box-shadow,transform] hover:z-20 hover:shadow-soft focus-visible:z-20",
        compact ? "flex items-center gap-1.5 py-0" : "py-1.5",
        s === "REQUESTED" && "border border-l-[3px] border-dashed border-marigold-600/70",
        s === "CHECKED_IN" && "ring-2 ring-sky-400/70 ring-inset",
        s === "COMPLETED" && "opacity-60",
        s === "NO_SHOW" && "text-muted line-through decoration-danger/60",
        !solid && "text-ink",
      )}
      style={style}
    >
      {compact ? (
        <>
          <span className="shrink-0 font-semibold tabular">{item.timeLabel.split(" – ")[0]}</span>
          <span className="truncate font-medium">{item.patient}</span>
          {item.token && <TokenPill token={item.token} solid={solid} />}
        </>
      ) : (
        <>
          <span className="flex items-center justify-between gap-1">
            <span className="truncate font-semibold">{item.patient}</span>
            {item.token && <TokenPill token={item.token} solid={solid} />}
          </span>
          <span className={cn("mt-0.5 block truncate", solid ? "opacity-85" : "text-ink-soft")}>{item.service}</span>
          {height >= 64 && <span className={cn("mt-0.5 block truncate tabular", solid ? "opacity-75" : "text-muted")}>{item.timeLabel}</span>}
        </>
      )}
    </Link>
  );
}

function TokenPill({ token, solid }: { token: number; solid: boolean }) {
  return (
    <span className={cn("shrink-0 rounded-[999px_999px_4px_4px] px-1.5 text-[0.68rem] font-bold tabular", solid ? "bg-white/25" : "bg-ink text-white")}>
      {token}
    </span>
  );
}
