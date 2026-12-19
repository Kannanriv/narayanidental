"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, ArrowUpRight, Clock3, FileText, HeartHandshake, Smile, Sparkles, Stethoscope, Zap } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
import { CareStory } from "./care-story";
import { GUIDE_COPY, GUIDE_CTA } from "./guide-content";
import type { ResolvedConcern } from "./guide";

const T = GUIDE_COPY.symptoms;
const ICONS = { Zap, Sparkles, Smile, Stethoscope } as const;

/**
 * "What brings you in?": pick a concern from four pills. A large picture plays what's wrong,
 * what we do and the result; beside it, the patient's own words, one plain line, two facts,
 * the treatments and the booking button.
 */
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
    <section id="guide" aria-labelledby="guide-heading" className="scroll-mt-24 py-20 sm:py-28">
      <div className="container-page">
        <div className="flex flex-col items-center text-center">
          <h2 id="guide-heading" className="text-4xl font-semibold tracking-[-0.035em] sm:text-6xl sm:leading-[1.02]">
            <AccentText text={T.heading} />
          </h2>

          {/* Concerns */}
          <div
            role="tablist"
            aria-label="What brings you in"
            onKeyDown={onKey}
            className="scrollbar-none -mx-4 mt-8 flex max-w-[calc(100%+2rem)] snap-x gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:max-w-full sm:gap-1 sm:rounded-full sm:bg-white sm:p-1.5 sm:shadow-soft sm:ring-1 sm:ring-line"
          >
            {concerns.map((x, i) => {
              const I = ICONS[x.icon];
              const on = i === active;
              return (
                <button
                  key={x.id}
                  ref={(el) => {
                    tabs.current[i] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`guide-tab-${x.id}`}
                  aria-selected={on}
                  aria-controls="guide-panel"
                  tabIndex={on ? 0 : -1}
                  onClick={() => setActive(i)}
                  className={cn(
                    "inline-flex shrink-0 snap-start items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock sm:px-5 sm:py-3 sm:text-[0.95rem]",
                    on ? "bg-ink text-white shadow-[0_8px_20px_-10px_rgb(28_39_64/0.7)]" : "bg-white text-ink-soft ring-1 ring-line hover:text-ink sm:bg-transparent sm:ring-0",
                  )}
                >
                  <I className={cn("size-4", on ? "text-marigold" : "text-lagoon")} aria-hidden />
                  {x.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Answer */}
        <div
          id="guide-panel"
          role="tabpanel"
          aria-labelledby={`guide-tab-${c.id}`}
          className="mt-8 rounded-[2rem] border border-line bg-white p-3 shadow-soft sm:p-4"
        >
          <div key={c.id} className="grid gap-6 motion-safe:animate-fade lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-4">
            <CareStory id={c.id} labels={T.stepLabels} />

            <div className="flex flex-col px-3 pb-4 sm:px-6 lg:px-10 lg:py-10">
              <p className="font-display text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-[2.75rem]">“{c.say}”</p>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-soft">{c.short}</p>

              <dl className="mt-7 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-mist-2 px-4 py-3.5">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-lagoon">
                    <Clock3 className="size-3.5" aria-hidden />
                    {T.sittingsLabel}
                  </dt>
                  <dd className="mt-1 font-semibold leading-snug text-ink">{c.sittingsShort}</dd>
                </div>
                <div className="rounded-2xl bg-mist-2 px-4 py-3.5">
                  <dt className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-lagoon">
                    <HeartHandshake className="size-3.5" aria-hidden />
                    {T.hurtsLabel}
                  </dt>
                  <dd className="mt-1 font-semibold leading-snug text-ink">{c.hurtsShort}</dd>
                </div>
              </dl>

              {c.options.length > 0 && (
                <div className="mt-6">
                  <p className="text-xs font-semibold uppercase tracking-[0.1em] text-lagoon">{T.treatmentsLabel}</p>
                  <ul className="mt-2.5 flex flex-wrap gap-2">
                    {c.options.map((o) => (
                      <li key={o.id}>
                        <Link
                          href={`/services/${o.slug}`}
                          className="group inline-flex items-center gap-1 rounded-full py-1.5 pl-3.5 pr-2.5 text-sm font-medium text-ink ring-1 ring-line transition-colors hover:bg-peacock hover:text-white hover:ring-peacock"
                        >
                          {o.name}
                          <ArrowUpRight className="size-3.5 text-lagoon group-hover:text-white" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-8 flex flex-col gap-3 lg:mt-auto lg:pt-8">
                <Link href={c.bookHref} className={cn(buttonClass("accent", "lg"), "w-full justify-center sm:w-fit")}>
                  {GUIDE_CTA}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <span className="inline-flex items-center gap-2 text-sm text-muted">
                  <FileText className="size-4 shrink-0" aria-hidden />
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
