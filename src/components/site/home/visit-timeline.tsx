"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
import { VISIT_STEPS } from "./guide-content";

/** Your visit, step by step: the line fills as each step scrolls into view. Fully filled without JS or with reduced motion. */
export function VisitTimeline() {
  const [reached, setReached] = useState(VISIT_STEPS.length);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Start empty only for steps still below the fold, so nothing already on screen "un-fills".
    const firstBelow = items.current.findIndex((el) => el && el.getBoundingClientRect().top > window.innerHeight * 0.6);
    if (firstBelow === -1) return;
    setReached(firstBelow);
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.step);
          setReached((r) => Math.max(r, i + 1));
        }
      },
      { rootMargin: "0px 0px -40% 0px" },
    );
    items.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const progress = VISIT_STEPS.length > 1 ? Math.max(0, reached - 1) / (VISIT_STEPS.length - 1) : 1;

  return (
    <section aria-labelledby="visit-heading" className="bg-mist-2 py-16 sm:py-24">
      <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 id="visit-heading" className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]">
            <AccentText text="Your visit, *step by step*" />
          </h2>
          <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-soft">No surprises: you know the plan and the cost before treatment begins.</p>
        </div>

        <ol className="relative">
          {/* Track and fill */}
          <span aria-hidden className="absolute bottom-6 left-[1.375rem] top-6 w-px bg-line" />
          <span
            aria-hidden
            className="absolute left-[1.375rem] top-6 w-px origin-top bg-peacock transition-transform duration-700 ease-out"
            style={{ bottom: "1.5rem", transform: `scaleY(${progress})` }}
          />
          {VISIT_STEPS.map((s, i) => {
            const on = i < reached;
            return (
              <li
                key={s.title}
                ref={(el) => {
                  items.current[i] = el;
                }}
                data-step={i}
                className="relative grid grid-cols-[2.75rem_1fr] gap-5 pb-10 last:pb-0"
              >
                <span
                  className={cn(
                    "relative z-10 grid size-11 place-items-center rounded-[999px_999px_0.7rem_0.7rem] font-display text-lg font-semibold tabular transition-colors duration-500",
                    on ? "bg-peacock text-white shadow-soft" : "border border-line bg-white text-muted",
                  )}
                >
                  {i + 1}
                </span>
                <div className="pt-1.5">
                  <h3 className={cn("text-xl font-semibold transition-colors duration-500", on ? "text-ink" : "text-ink-soft")}>{s.title}</h3>
                  <p className="mt-1.5 max-w-lg leading-relaxed text-ink-soft">{s.text}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
