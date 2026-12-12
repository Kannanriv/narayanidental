"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { GRID_START_MIN, nowLineTop } from "@/server/dashboard/day-grid";

function istNowMinutes() {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(new Date());
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return (h % 24) * 60 + m;
}

/** Scroll container for the day grid. On mount scrolls so "now" (or the first appointment) is in view. */
export function GridScroller({ children, focusMin, headerHeight }: { children: ReactNode; focusMin: number | null; headerHeight: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current && focusMin !== null) {
      const top = nowLineTop(Math.max(GRID_START_MIN, focusMin - 45)) ?? 0;
      ref.current.scrollTop = top;
    }
  }, [focusMin]);
  return (
    <div
      ref={ref}
      tabIndex={0}
      aria-label="Day schedule (scrollable)"
      className="relative max-h-[calc(100dvh-15rem)] min-h-[28rem] overflow-auto overscroll-contain rounded-[var(--radius-card)] border border-line bg-white shadow-soft focus-visible:outline-2"
      style={{ scrollPaddingTop: headerHeight }}
    >
      {children}
    </div>
  );
}

/** The red "now" rule across all columns; moves every 30 seconds. */
export function NowLine({ initialMin, gutter }: { initialMin: number; gutter: number }) {
  const [min, setMin] = useState(initialMin);
  useEffect(() => {
    const id = window.setInterval(() => setMin(istNowMinutes()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const top = nowLineTop(min);
  if (top === null) return null;
  return (
    <div aria-hidden className="pointer-events-none absolute right-0 z-20" style={{ top, left: gutter }}>
      <div className="relative h-0 border-t-2 border-danger/80">
        <span className="absolute -top-[5px] -left-[5px] size-2 rounded-full bg-danger" />
      </div>
    </div>
  );
}
