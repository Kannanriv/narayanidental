"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";

export type RailItem = { id: string; slug: string; name: string; tagline: string; duration: string; image: string };

const pad = (n: number) => String(n).padStart(2, "0");

/** Pinned heading with a live "03 / 11" progress line; rows scroll beneath it and the centred one lights up. */
export function TreatmentRailList({ items }: { items: RailItem[] }) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const el = list.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    // A thin band across the middle of the screen: whichever row crosses it is the current one.
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { rootMargin: "-55% 0px -40% 0px" },
    );
    Array.from(el.children).forEach((li, i) => {
      (li as HTMLElement).dataset.index = String(i);
      io.observe(li);
    });
    return () => io.disconnect();
  }, [items.length]);

  const current = items[active] ?? items[0];

  return (
    <section aria-labelledby="more-heading" className="pb-20 sm:pb-28">
      <div className="container-page">
        {/* Pinned heading */}
        <div className="sticky top-16 z-10 bg-ink pb-5 pt-14 sm:pt-20 lg:top-[4.5rem] lg:pb-7">
          <div className="mx-auto max-w-2xl text-center">
            <h2 id="more-heading" className="text-balance font-display text-3xl font-semibold leading-[1.04] tracking-[-0.035em] text-white sm:text-5xl lg:text-6xl">
              <AccentText text="Care for *every smile*" tone="dark" />
            </h2>
            <p className="mt-3 text-base leading-relaxed text-white/65 sm:mt-4 sm:text-lg">From check-ups to cosmetic work, everyday dentistry with the same specialist care.</p>
          </div>

          <div className="mx-auto mt-6 flex max-w-5xl items-center gap-4 text-sm" aria-hidden>
            <span className="tabular-nums text-white/45">
              <span className="font-semibold text-marigold">{pad(active + 1)}</span> / {pad(items.length)}
            </span>
            <span className="relative h-px flex-1 bg-white/15">
              <span
                className="absolute inset-y-0 left-0 bg-marigold transition-[width] duration-500 ease-out"
                style={{ width: `${((active + 1) / items.length) * 100}%` }}
              />
            </span>
            <span key={current.id} className="max-w-[45%] truncate font-medium text-white/80 motion-safe:animate-fade">
              {current.name}
            </span>
          </div>
          {/* Soft edge the rows slide under */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-full h-12 bg-gradient-to-b from-ink to-transparent" />
        </div>

        <ul ref={list} className="mx-auto max-w-5xl">
          {items.map((s, i) => {
            const on = i === active;
            return (
              <li key={s.id} className="border-b border-white/10">
                <Link
                  href={`/services/${s.slug}`}
                  onMouseEnter={() => setActive(i)}
                  onFocus={() => setActive(i)}
                  className="group grid grid-cols-[1fr_auto] items-center gap-6 py-7 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:py-9"
                >
                  <div className={cn("transition-[opacity,transform] duration-500 ease-out", on ? "translate-x-2 opacity-100" : "opacity-45")}>
                    <h3 className="flex items-center gap-3 font-display text-2xl font-medium tracking-[-0.02em] text-white sm:text-[2.1rem]">
                      <span className={cn("hidden w-9 font-sans text-sm font-semibold tabular-nums transition-colors sm:inline", on ? "text-marigold" : "text-white/35")}>{pad(i + 1)}</span>
                      {s.name}
                      <ArrowUpRight className={cn("size-5 text-marigold transition-all duration-300", on ? "opacity-100" : "opacity-0")} aria-hidden />
                    </h3>
                    <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-white/60 sm:pl-12">
                      {s.tagline || s.duration}
                      {s.tagline && <span className="text-white/40"> · {s.duration}</span>}
                    </p>
                  </div>
                  <div
                    className={cn(
                      "relative h-20 w-28 overflow-hidden rounded-2xl transition-[transform,opacity] duration-700 ease-out sm:h-24 sm:w-40 lg:h-28 lg:w-48",
                      on ? "scale-100 opacity-100" : "scale-95 opacity-40",
                    )}
                  >
                    <Image
                      src={s.image}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 12rem, 7rem"
                      className={cn("object-cover transition duration-700", on ? "grayscale-0" : "grayscale")}
                    />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="mt-10 text-center">
          <Link href="/services" className="inline-flex h-12 items-center rounded-full px-6 font-semibold text-white ring-1 ring-white/30 hover:bg-white/10">
            All treatments
          </Link>
        </div>
      </div>
    </section>
  );
}
