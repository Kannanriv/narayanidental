"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

/** Previous / next buttons for a horizontal scroll-snap row, found by element id. Desktop only. */
export function RailControls({ target, label }: { target: string; label: string }) {
  const scroll = (dir: 1 | -1) => {
    const el = document.getElementById(target);
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * (card.offsetWidth + 20), behavior: reduce ? "auto" : "smooth" });
  };
  const btn =
    "grid size-11 place-items-center rounded-full border border-line bg-white text-ink transition-colors hover:border-peacock hover:text-peacock focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock";
  return (
    <div className="hidden gap-2 md:flex">
      <button type="button" className={btn} onClick={() => scroll(-1)} aria-label={`Previous ${label}`} aria-controls={target}>
        <ChevronLeft className="size-5" aria-hidden />
      </button>
      <button type="button" className={btn} onClick={() => scroll(1)} aria-label={`Next ${label}`} aria-controls={target}>
        <ChevronRight className="size-5" aria-hidden />
      </button>
    </div>
  );
}
