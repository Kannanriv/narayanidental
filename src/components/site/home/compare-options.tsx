"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
import { COMPARISONS, GUIDE_COPY, GUIDE_CTA } from "./guide-content";

const T = GUIDE_COPY.compare;

/** Side-by-side trade-offs between treatments. No money: that comes as a written estimate at consultation. */
export function CompareOptions({ optionLinks }: { optionLinks: Record<string, string> }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const c = COMPARISONS[active];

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
    setActive(next);
    tabs.current[next]?.focus();
  };

  const optionName = (i: number) => {
    const href = optionLinks[`${c.id}:${i}`];
    const name = c.options[i].name;
    return href ? (
      <Link href={href} className="underline decoration-line underline-offset-4 hover:text-peacock hover:decoration-peacock">
        {name}
      </Link>
    ) : (
      name
    );
  };

  return (
    <section aria-labelledby="compare-heading" className="py-20 sm:py-28">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 id="compare-heading" className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]">
              <AccentText text={T.heading} />
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-soft">{T.intro}</p>
          </div>
          <div role="tablist" aria-label={T.heading.replace(/\*/g, "")} onKeyDown={onKey} className="inline-flex flex-wrap rounded-full border border-line bg-white p-1">
            {COMPARISONS.map((x, i) => (
              <button
                key={x.id}
                ref={(el) => {
                  tabs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`compare-tab-${x.id}`}
                aria-selected={i === active}
                aria-controls="compare-panel"
                tabIndex={i === active ? 0 : -1}
                onClick={() => setActive(i)}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock sm:px-5",
                  i === active ? "bg-peacock text-white" : "text-ink-soft hover:text-ink",
                )}
              >
                {x.tab}
              </button>
            ))}
          </div>
        </div>

        <div id="compare-panel" role="tabpanel" aria-labelledby={`compare-tab-${c.id}`} className="mt-10">
          <div key={c.id} className="motion-safe:animate-fade">
            {/* Desktop: a real table */}
            <div className="hidden overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-soft md:block">
              <table className="w-full table-fixed border-collapse text-left">
                <caption className="sr-only">{c.title}</caption>
                <thead>
                  <tr className="border-b border-line">
                    <td className="w-[22%] p-6 align-bottom">
                      <span className="font-display text-lg font-semibold text-ink">{c.title}</span>
                    </td>
                    {c.options.map((o, i) => (
                      <th key={o.name} scope="col" className={cn("p-6 align-bottom font-display text-lg font-semibold text-ink", i === 0 && "bg-mist-2")}>
                        {optionName(i)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {c.rows.map((r) => (
                    <tr key={r.label} className="border-b border-line last:border-0">
                      <th scope="row" className="p-6 align-top text-sm font-semibold text-muted">
                        {r.label}
                      </th>
                      {r.values.map((v, i) => (
                        <td key={i} className={cn("p-6 align-top leading-relaxed text-ink", i === 0 && "bg-mist-2")}>
                          {v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phones: swipe one option at a time */}
            <MobileCards key={`m-${c.id}`} count={c.options.length}>
              {c.options.map((o, i) => (
                <article key={o.name} className="w-[85%] shrink-0 snap-center rounded-[1.5rem] border border-line bg-white p-5 shadow-soft" aria-label={o.name}>
                  <h3 className="font-display text-xl font-semibold text-ink">{optionName(i)}</h3>
                  <dl className="mt-4 space-y-3.5">
                    {c.rows.map((r) => (
                      <div key={r.label}>
                        <dt className="text-xs font-semibold text-muted">{r.label}</dt>
                        <dd className="mt-0.5 leading-snug text-ink">{r.values[i]}</dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </MobileCards>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
          <p className="max-w-xl text-ink-soft">{T.footer}</p>
          <Link href="/book" className={buttonClass("accent", "md")}>
            {GUIDE_CTA}
          </Link>
        </div>
      </div>
    </section>
  );
}

/** Horizontal scroll-snap row with dots that follow the visible card. */
function MobileCards({ count, children }: { count: number; children: React.ReactNode }) {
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
    <div className="md:hidden">
      <div ref={row} className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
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
