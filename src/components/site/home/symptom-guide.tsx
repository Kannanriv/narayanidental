"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, Clock3, FileText, HeartHandshake, Smile, Sparkles, Stethoscope, Zap } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { durationLabel } from "@/components/site/service-bits";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
import { GUIDE_COPY, GUIDE_CTA } from "./guide-content";

const T = GUIDE_COPY.symptoms;
import type { ResolvedConcern } from "./guide";

const ICONS = { Zap, Sparkles, Smile, Stethoscope } as const;

/** "What brings you in?": pick how you feel, learn what's happening, your options and whether it hurts. */
export function SymptomGuide({ concerns }: { concerns: ResolvedConcern[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const c = concerns[active];
  if (!c) return null;

  const onKey = (e: KeyboardEvent) => {
    const last = concerns.length - 1;
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown" ? (active === last ? 0 : active + 1)
      : e.key === "ArrowLeft" || e.key === "ArrowUp" ? (active === 0 ? last : active - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <section id="guide" aria-labelledby="guide-heading" className="scroll-mt-24 py-16 sm:py-24">
      <div className="container-page">
        <div className="max-w-2xl">
          <h2 id="guide-heading" className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]">
            <AccentText text={T.heading} />
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft">
            {T.intro}
          </p>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[18rem_1fr] lg:gap-10">
          <div
            role="tablist"
            aria-label="What brings you in"
            aria-orientation="vertical"
            onKeyDown={onKey}
            className="scrollbar-none -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
          >
            {concerns.map((x, i) => {
              const I = ICONS[x.icon];
              const selected = i === active;
              return (
                <button
                  key={x.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`guide-tab-${x.id}`}
                  aria-selected={selected}
                  aria-controls="guide-panel"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={cn(
                    "group flex shrink-0 snap-start items-center gap-3 rounded-full border px-4 py-2.5 text-left transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock lg:rounded-2xl lg:px-5 lg:py-4",
                    selected ? "border-peacock bg-peacock text-white shadow-lift" : "border-line bg-white text-ink hover:border-peacock/40 hover:bg-mist-2",
                  )}
                >
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-full lg:size-10", selected ? "bg-white/15" : "bg-mist text-peacock")}>
                    <I className="size-4 lg:size-5" aria-hidden />
                  </span>
                  <span className="leading-tight">
                    <span className="block font-display text-[0.98rem] font-semibold lg:text-lg">{x.label}</span>
                    <span className={cn("hidden text-sm lg:block", selected ? "text-white/75" : "text-muted")}>“{x.say}”</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div
            id="guide-panel"
            role="tabpanel"
            aria-labelledby={`guide-tab-${c.id}`}
            className="relative overflow-hidden rounded-[1.75rem] border border-line bg-white p-6 shadow-soft sm:p-10"
          >
            <div key={c.id} className="motion-safe:animate-fade">
              <p className="text-sm font-semibold text-lagoon">{T.happeningLabel}</p>
              <p className="mt-2 max-w-2xl font-display text-xl leading-snug text-ink sm:text-[1.6rem] sm:leading-[1.3]">{c.happening}</p>

              {c.options.length > 0 && (
                <div className="mt-8">
                  <p className="text-sm font-semibold text-lagoon">{T.optionsLabel}</p>
                  <ul className="mt-3 flex flex-wrap gap-2.5">
                    {c.options.map((o) => (
                      <li key={o.id}>
                        <Link
                          href={`/services/${o.slug}`}
                          className="group inline-flex items-center gap-2 rounded-full border border-line bg-mist-2 py-2 pl-4 pr-3 text-[0.95rem] font-semibold text-ink transition-colors hover:border-peacock/40 hover:bg-white"
                        >
                          {o.name}
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted">
                            <Clock3 className="size-3.5" aria-hidden />
                            {durationLabel(o.durationMins)} {T.perSitting}
                          </span>
                          <ArrowRight className="size-4 text-peacock transition-transform group-hover:translate-x-0.5" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <dl className="mt-8 grid gap-6 border-t border-line pt-7 sm:grid-cols-2">
                <div className="flex gap-3">
                  <Clock3 className="mt-0.5 size-5 shrink-0 text-peacock" aria-hidden />
                  <div>
                    <dt className="font-semibold text-ink">{T.sittingsLabel}</dt>
                    <dd className="mt-1 leading-relaxed text-ink-soft">{c.sittings}</dd>
                  </div>
                </div>
                <div className="flex gap-3">
                  <HeartHandshake className="mt-0.5 size-5 shrink-0 text-peacock" aria-hidden />
                  <div>
                    <dt className="font-semibold text-ink">{T.hurtsLabel}</dt>
                    <dd className="mt-1 leading-relaxed text-ink-soft">{c.hurts}</dd>
                  </div>
                </div>
              </dl>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href={c.bookHref} className={buttonClass("accent", "lg")}>
                  {GUIDE_CTA}
                </Link>
                <span className="inline-flex items-center gap-2 text-sm text-muted">
                  <FileText className="size-4" aria-hidden />
                  {GUIDE_COPY.estimateNote}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
