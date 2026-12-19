"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import { ArrowRight, ArrowUpRight, Clock3, FileText, HeartHandshake, Smile, Sparkles, Stethoscope, Zap } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { durationLabel } from "@/components/site/service-bits";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
import { GUIDE_COPY, GUIDE_CTA } from "./guide-content";
import type { ResolvedConcern } from "./guide";

const T = GUIDE_COPY.symptoms;
const ICONS = { Zap, Sparkles, Smile, Stethoscope } as const;
const num = (i: number) => String(i + 1).padStart(2, "0");

/**
 * "What brings you in?": one card. A numbered rail of concerns on the left; on the right the
 * patient's own words as the headline, what's going on, the treatment options as a list, and
 * two answer tiles (sittings, pain) above the booking button.
 */
export function SymptomGuide({ concerns }: { concerns: ResolvedConcern[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const c = concerns[active];
  if (!c) return null;
  const Icon = ICONS[c.icon];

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
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
          <h2 id="guide-heading" className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]">
            <AccentText text={T.heading} />
          </h2>
          <p className="max-w-md text-lg leading-relaxed text-ink-soft">{T.intro}</p>
        </div>

        <div className="mt-10 grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[2rem] border border-line bg-white shadow-soft lg:grid-cols-[22rem_minmax(0,1fr)]">
          {/* Rail */}
          <div className="flex flex-col border-b border-line bg-mist-2 p-3 lg:border-b-0 lg:border-r lg:p-5">
            <div
              role="tablist"
              aria-label="What brings you in"
              aria-orientation="vertical"
              onKeyDown={onKey}
              className="scrollbar-none flex snap-x gap-2 overflow-x-auto lg:flex-col lg:overflow-visible"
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
                      "relative flex shrink-0 snap-start items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock lg:gap-4 lg:py-4",
                      selected ? "bg-white text-ink shadow-soft ring-1 ring-line" : "text-ink-soft hover:bg-white/60",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "absolute inset-y-3 left-0 w-[3px] rounded-full bg-marigold transition-opacity duration-200",
                        selected ? "opacity-100" : "opacity-0",
                      )}
                    />
                    <span className={cn("hidden w-6 font-display text-sm font-semibold tabular-nums lg:block", selected ? "text-marigold-600" : "text-muted")}>
                      {num(i)}
                    </span>
                    <span
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-full transition-colors lg:size-10",
                        selected ? "bg-peacock text-white" : "bg-white text-peacock ring-1 ring-line",
                      )}
                    >
                      <I className="size-4 lg:size-[1.1rem]" aria-hidden />
                    </span>
                    <span className="min-w-0 leading-tight">
                      <span className="block font-display text-[0.98rem] font-semibold text-ink lg:text-[1.05rem]">{x.label}</span>
                      <span className="mt-0.5 hidden text-sm text-muted lg:block">“{x.say}”</span>
                    </span>
                    <ArrowRight
                      aria-hidden
                      className={cn(
                        "ml-auto hidden size-4 shrink-0 text-peacock transition-all duration-200 lg:block",
                        selected ? "translate-x-0 opacity-100" : "-translate-x-1 opacity-0",
                      )}
                    />
                  </button>
                );
              })}
            </div>

            <p className="mt-auto hidden items-start gap-2.5 border-t border-line px-2 pt-5 text-sm leading-relaxed text-muted lg:flex">
              <FileText className="mt-0.5 size-4 shrink-0 text-lagoon" aria-hidden />
              {GUIDE_COPY.estimateNote}
            </p>
          </div>

          {/* Answer */}
          <div id="guide-panel" role="tabpanel" aria-labelledby={`guide-tab-${c.id}`} className="p-6 sm:p-10 lg:p-12">
            <div key={c.id} className="motion-safe:animate-fade">
              <div className="flex items-center justify-between gap-4">
                <span className="inline-flex items-center gap-2 rounded-full bg-mist px-3 py-1 text-sm font-semibold text-peacock">
                  <Icon className="size-4" aria-hidden />
                  {c.label}
                </span>
                <span className="font-display text-sm font-semibold tabular-nums text-muted">
                  {num(active)} <span className="text-line">/</span> {num(concerns.length - 1)}
                </span>
              </div>

              <p className="mt-6 font-display text-3xl font-semibold tracking-[-0.02em] text-ink sm:text-[2.5rem] sm:leading-[1.1]">
                “{c.say}”
              </p>

              <div className="mt-6 grid gap-8 xl:grid-cols-[1fr_17rem] xl:gap-12">
                <div>
                  <p className="text-sm font-semibold uppercase tracking-[0.12em] text-lagoon">{T.happeningLabel}</p>
                  <p className="mt-3 max-w-xl text-[1.05rem] leading-relaxed text-ink-soft sm:text-lg">{c.happening}</p>
                </div>

                {c.options.length > 0 && (
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.12em] text-lagoon">{T.optionsLabel}</p>
                    <ul className="mt-2 divide-y divide-line">
                      {c.options.map((o) => (
                        <li key={o.id}>
                          <Link href={`/services/${o.slug}`} className="group flex items-center gap-3 py-3">
                            <span className="min-w-0 flex-1">
                              <span className="block font-semibold text-ink group-hover:text-peacock">{o.name}</span>
                              <span className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
                                <Clock3 className="size-3.5" aria-hidden />
                                {durationLabel(o.durationMins)} {T.perSitting}
                              </span>
                            </span>
                            <span className="grid size-8 shrink-0 place-items-center rounded-full ring-1 ring-line transition-colors group-hover:bg-peacock group-hover:text-white group-hover:ring-peacock">
                              <ArrowUpRight className="size-4" aria-hidden />
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <dl className="mt-8 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl bg-mist-2 p-5">
                  <dt className="flex items-center gap-2 font-semibold text-ink">
                    <Clock3 className="size-[1.1rem] text-peacock" aria-hidden />
                    {T.sittingsLabel}
                  </dt>
                  <dd className="mt-2 leading-relaxed text-ink-soft">{c.sittings}</dd>
                </div>
                <div className="rounded-2xl bg-mist-2 p-5">
                  <dt className="flex items-center gap-2 font-semibold text-ink">
                    <HeartHandshake className="size-[1.1rem] text-peacock" aria-hidden />
                    {T.hurtsLabel}
                  </dt>
                  <dd className="mt-2 leading-relaxed text-ink-soft">{c.hurts}</dd>
                </div>
              </dl>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href={c.bookHref} className={buttonClass("accent", "lg")}>
                  {GUIDE_CTA}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
                <span className="inline-flex items-center gap-2 text-sm text-muted lg:hidden">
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
