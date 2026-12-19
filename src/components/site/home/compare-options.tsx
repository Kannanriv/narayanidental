"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight, BadgeCheck, ChevronDown, FileText, HeartHandshake, Smile, Sparkles, Stethoscope, Sun, Zap } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
import { COMPARISONS, GUIDE_COPY, GUIDE_CTA } from "./guide-content";

const T = GUIDE_COPY.compare;
const ICONS = { Sparkles, Zap, Smile, Sun } as const;
const TRUST_ICONS = [FileText, Stethoscope, HeartHandshake] as const;
/** Rows shown on each option card; the rest wait in "Compare every detail". */
const CARD_ROWS = 3;

/**
 * "Find the option that fits you": pick a situation, get a hook, then one card per treatment
 * (what it is, who it suits, the key facts) with the full table one tap away. No money: that comes
 * as a written estimate at consultation.
 */
export function CompareOptions({ optionLinks }: { optionLinks: Record<string, string> }) {
  const [active, setActive] = useState(0);
  const [detail, setDetail] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const c = COMPARISONS[active];

  const pick = (i: number) => {
    setActive(i);
    setDetail(false);
  };
  const onKey = (e: KeyboardEvent) => {
    const last = COMPARISONS.length - 1;
    const next =
      e.key === "ArrowRight" ? (active === last ? 0 : active + 1)
      : e.key === "ArrowLeft" ? (active === 0 ? last : active - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    pick(next);
    tabs.current[next]?.focus();
  };

  const cards = c.options.map((o, i) => {
    const href = optionLinks[`${c.id}:${i}`];
    const featured = !!o.badge;
    return (
      <article
        key={o.name}
        aria-label={o.name}
        style={{ animationDelay: `${i * 90}ms` }}
        className={cn(
          "group/card relative flex w-[86%] shrink-0 snap-center flex-col rounded-[1.75rem] p-6 transition-[transform,box-shadow] duration-300 motion-safe:animate-rise md:w-auto md:hover:-translate-y-1 sm:p-7",
          featured ? "bg-ink text-white shadow-lift" : "border border-line bg-white text-ink shadow-soft md:hover:shadow-lift",
        )}
      >
        {o.badge && (
          <span className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full bg-marigold px-3 py-1 text-xs font-bold text-ink">
            <BadgeCheck className="size-3.5" aria-hidden />
            {o.badge}
          </span>
        )}
        <h3 className={cn("font-display text-2xl font-semibold tracking-[-0.02em]", featured ? "text-white" : "text-ink")}>{o.name}</h3>
        <p className={cn("mt-2 leading-relaxed", featured ? "text-white/75" : "text-ink-soft")}>{o.tagline}</p>

        <p className={cn("mt-5 rounded-2xl px-4 py-3 text-sm leading-relaxed", featured ? "bg-white/10 text-white/85" : "bg-mist-2 text-ink-soft")}>
          <span className={cn("font-semibold", featured ? "text-marigold" : "text-peacock")}>{T.bestForLabel}: </span>
          {o.bestFor}
        </p>

        <dl className={cn("mt-5 space-y-3 border-t pt-5", featured ? "border-white/15" : "border-line")}>
          {c.rows.slice(0, CARD_ROWS).map((r) => (
            <div key={r.label}>
              <dt className={cn("text-xs font-semibold uppercase tracking-[0.1em]", featured ? "text-white/50" : "text-muted")}>{r.label}</dt>
              <dd className={cn("mt-1 leading-snug", featured ? "text-white" : "text-ink")}>{r.values[i]}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-auto pt-6">
          <Link
            href={href ?? "/book"}
            className={cn(
              "inline-flex items-center gap-2 font-semibold underline-offset-4 hover:underline",
              featured ? "text-marigold" : "text-peacock",
            )}
          >
            {href ? T.learnMore : GUIDE_CTA}
            <ArrowRight className="size-4 transition-transform group-hover/card:translate-x-1" aria-hidden />
          </Link>
        </div>
      </article>
    );
  });

  return (
    <section aria-labelledby="compare-heading" className="py-20 sm:py-28">
      <div className="container-page">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-marigold-600">{T.eyebrow}</p>
          <h2 id="compare-heading" className="mt-3 text-balance text-4xl font-semibold tracking-[-0.035em] sm:text-6xl sm:leading-[1.02]">
            <AccentText text={T.heading} />
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">{T.intro}</p>
        </div>

        {/* Situations */}
        <div
          role="tablist"
          aria-label={T.heading.replace(/\*/g, "")}
          onKeyDown={onKey}
          className="scrollbar-none -mx-4 mt-10 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:mx-auto sm:w-fit sm:flex-wrap sm:justify-center sm:overflow-visible sm:rounded-full sm:border sm:border-line sm:bg-white sm:p-1.5 sm:shadow-soft"
        >
          {COMPARISONS.map((x, i) => {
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
                id={`compare-tab-${x.id}`}
                aria-selected={on}
                aria-controls="compare-panel"
                tabIndex={on ? 0 : -1}
                onClick={() => pick(i)}
                className={cn(
                  "inline-flex shrink-0 snap-start items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock sm:px-5",
                  on ? "bg-peacock text-white" : "bg-white text-ink-soft ring-1 ring-line hover:text-ink sm:bg-transparent sm:ring-0",
                )}
              >
                <I className={cn("size-4", on ? "text-marigold" : "text-lagoon")} aria-hidden />
                {x.tab}
              </button>
            );
          })}
        </div>

        <div id="compare-panel" role="tabpanel" aria-labelledby={`compare-tab-${c.id}`} className="mt-10">
          <div key={c.id}>
            <p className="mx-auto max-w-2xl text-balance text-center font-display text-2xl font-semibold leading-snug tracking-[-0.02em] text-ink motion-safe:animate-fade sm:text-3xl">
              <AccentText text={c.hook} />
            </p>

            {/* Desktop: cards side by side */}
            <div className={cn("mt-8 hidden items-stretch gap-5 md:grid", c.options.length === 3 ? "md:grid-cols-3" : "md:mx-auto md:max-w-4xl md:grid-cols-2")}>{cards}</div>
            {/* Phones: swipe */}
            <MobileCards key={`m-${c.id}`} count={c.options.length}>
              {cards}
            </MobileCards>

            {/* Full detail */}
            <div className="mt-8 text-center">
              <button
                type="button"
                aria-expanded={detail}
                aria-controls="compare-detail"
                onClick={() => setDetail((d) => !d)}
                className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold text-peacock ring-1 ring-line transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock"
              >
                {detail ? T.detailClose : T.detailOpen}
                <ChevronDown className={cn("size-4 transition-transform duration-300", detail && "rotate-180")} aria-hidden />
              </button>
            </div>
            <div
              id="compare-detail"
              className={cn("grid transition-[grid-template-rows,opacity] duration-500 ease-out", detail ? "mt-6 grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}
              inert={!detail}
            >
              <div className="overflow-hidden">
                <div className="overflow-x-auto rounded-[1.5rem] border border-line bg-white">
                  <table className="w-full min-w-[40rem] table-fixed border-collapse text-left text-sm">
                    <caption className="sr-only">{c.title}</caption>
                    <thead>
                      <tr className="border-b border-line">
                        <td className="w-[22%] p-5 font-display font-semibold text-ink">{c.title}</td>
                        {c.options.map((o) => (
                          <th key={o.name} scope="col" className={cn("p-5 font-display font-semibold text-ink", o.badge && "bg-mist-2")}>
                            {o.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {c.rows.map((r) => (
                        <tr key={r.label} className="border-b border-line last:border-0">
                          <th scope="row" className="p-5 align-top font-semibold text-muted">
                            {r.label}
                          </th>
                          {r.values.map((v, i) => (
                            <td key={i} className={cn("p-5 align-top leading-relaxed text-ink", c.options[i]?.badge && "bg-mist-2")}>
                              {v}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Trust + action */}
        <div className="mt-12 flex flex-col items-center justify-between gap-6 rounded-[1.75rem] bg-white p-6 ring-1 ring-line sm:p-8 lg:flex-row">
          <ul className="grid gap-4 sm:grid-cols-3 sm:gap-6">
            {T.trust.map((t, i) => {
              const I = TRUST_ICONS[i];
              return (
                <li key={t} className="flex items-start gap-3 text-sm leading-snug text-ink-soft">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mist text-peacock">
                    <I className="size-4" aria-hidden />
                  </span>
                  <span className="pt-2">{t}</span>
                </li>
              );
            })}
          </ul>
          <Link href="/book" className={buttonClass("accent", "lg", "shrink-0")}>
            {GUIDE_CTA}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Horizontal scroll-snap row with dots that follow the visible card. */
function MobileCards({ count, children }: { count: number; children: ReactNode }) {
  const row = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const el = row.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(Number((e.target as HTMLElement).dataset.index));
      },
      { root: el, threshold: 0.6 },
    );
    Array.from(el.children).forEach((child, i) => {
      (child as HTMLElement).dataset.index = String(i);
      io.observe(child);
    });
    return () => io.disconnect();
  }, [count]);

  return (
    <div className="mt-8 md:hidden">
      <div ref={row} className="scrollbar-none -mx-4 flex snap-x snap-mandatory items-stretch gap-3 overflow-x-auto px-4 pb-2">
        {children}
      </div>
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={cn("h-1.5 rounded-full transition-all duration-300", i === current ? "w-6 bg-peacock" : "w-1.5 bg-line")} />
        ))}
      </div>
    </div>
  );
}
