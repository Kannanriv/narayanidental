"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Award, CalendarCheck2, ChevronLeft, ChevronRight } from "lucide-react";
import { SiteImage } from "@/components/site/site-image";
import { cn } from "@/lib/utils";

export interface DoctorCard {
  id: string;
  name: string;
  role: string;
  photo: string;
  qualifications: string;
  experienceYears: number;
  bio: string;
}

const EASE = "ease-[cubic-bezier(0.22,0.8,0.2,1)]";

/**
 * Specialists as an expanding gallery. On desktop the active card widens smoothly (hover, tap, focus or the arrows)
 * and reveals qualifications, experience, a short bio and a booking button. On phones the cards swipe, details shown.
 */
export function DoctorCardRow({ doctors, children }: { doctors: DoctorCard[]; children: React.ReactNode }) {
  const [active, setActive] = useState(0);
  const step = (d: number) => setActive((a) => (a + d + doctors.length) % doctors.length);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-6">
        {children}
        {doctors.length > 1 && (
          <div className="hidden gap-2 lg:flex">
            {[
              { d: -1, Icon: ChevronLeft, label: "Previous specialist" },
              { d: 1, Icon: ChevronRight, label: "Next specialist" },
            ].map(({ d, Icon, label }) => (
              <button
                key={d}
                type="button"
                onClick={() => step(d)}
                aria-label={label}
                className="grid size-11 place-items-center rounded-full text-ink ring-1 ring-ink/20 transition-colors hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock"
              >
                <Icon className="size-5" aria-hidden />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Desktop: expanding gallery */}
      <ul className="mt-12 hidden h-[34rem] gap-3 lg:mt-16 lg:flex">
        {doctors.map((d, i) => {
          const on = i === active;
          return (
            <li
              key={d.id}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
              className={cn(
                "relative min-w-0 cursor-pointer transition-[flex-grow] duration-700 motion-reduce:transition-none",
                EASE,
                on ? "grow-[2.4] cursor-default" : "grow",
              )}
              style={{ flexBasis: 0 }}
            >
              <Card d={d} on={on} />
            </li>
          );
        })}
      </ul>

      {/* Phones and tablets: swipe */}
      <SwipeRow count={doctors.length}>
        {doctors.map((d) => (
          <li key={d.id} className="w-[82%] shrink-0 snap-center sm:w-[46%]">
            <Card d={d} on mobile />
          </li>
        ))}
      </SwipeRow>
    </>
  );
}

function Card({ d, on, mobile = false }: { d: DoctorCard; on: boolean; mobile?: boolean }) {
  const first = d.name.replace(/^Dr\.?\s*/i, "").split(/\s+/)[0];
  return (
    <article
      aria-label={d.name}
      className={cn(
        "group relative h-full overflow-hidden rounded-[1.5rem] bg-gradient-to-b from-[#efeeea] to-[#d9d7d0] ring-1 ring-ink/5 transition-shadow duration-700",
        mobile ? "aspect-[3/4.4]" : "",
        on && !mobile && "shadow-[0_30px_60px_-30px_rgb(28_39_64/0.55)]",
      )}
    >
      <SiteImage
        src={d.photo}
        alt=""
        fill
        sizes="(min-width: 1024px) 34rem, (min-width: 640px) 46vw, 82vw"
        className={cn("object-cover object-top transition-[transform,filter] duration-1000", EASE, on ? "scale-[1.03]" : "scale-100 saturate-[0.85]")}
      />
      <div className={cn("absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/80 to-transparent px-5 pb-5 pt-24 transition-[padding] duration-700 sm:px-6 sm:pb-6", EASE)}>
        <h3 className="font-display text-lg font-semibold leading-tight text-white sm:text-xl">{d.name}</h3>
        <p className="mt-1 text-sm text-white/75">{d.role}</p>

        {/* Details: always on phones; slide open on the active desktop card */}
        <div className={cn("grid transition-[grid-template-rows,opacity] duration-700", EASE, on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
          <div className="min-h-0 overflow-hidden">
            <div className={cn("pt-4 transition-transform duration-700", EASE, on ? "translate-y-0" : "translate-y-3")}>
              <div className="flex flex-wrap gap-2 text-xs font-semibold text-white">
                {d.experienceYears > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">
                    <Award className="size-3.5 text-marigold" aria-hidden />
                    {d.experienceYears}+ years
                  </span>
                )}
                {d.qualifications && <span className="rounded-full bg-white/15 px-3 py-1 backdrop-blur-sm">{d.qualifications}</span>}
              </div>
              {d.bio && !mobile && <p className="mt-3 line-clamp-2 max-w-md text-sm leading-relaxed text-white/80">{d.bio}</p>}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Link
                  href={`/book?doctor=${encodeURIComponent(d.id)}`}
                  tabIndex={on ? undefined : -1}
                  className="inline-flex items-center gap-2 rounded-full bg-marigold px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-marigold-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <CalendarCheck2 className="size-4" aria-hidden />
                  Book with Dr {first}
                </Link>
                <Link
                  href="/doctors"
                  tabIndex={on ? undefined : -1}
                  className="group/p inline-flex items-center gap-1.5 text-sm font-semibold text-white underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Profile
                  <ArrowRight className="size-4 transition-transform group-hover/p:translate-x-0.5" aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

/** Scroll-snap row with dots that follow the visible card. */
function SwipeRow({ count, children }: { count: number; children: React.ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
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
    Array.from(el.children).forEach((c, i) => {
      (c as HTMLElement).dataset.index = String(i);
      io.observe(c);
    });
    return () => io.disconnect();
  }, [count]);

  return (
    <div className="mt-10 lg:hidden">
      <ul ref={row} className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2">
        {children}
      </ul>
      {count > 1 && (
        <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className={cn("h-1.5 rounded-full transition-all duration-300", i === current ? "w-6 bg-peacock" : "w-1.5 bg-line")} />
          ))}
        </div>
      )}
    </div>
  );
}
