"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { SiteImage } from "@/components/site/site-image";
import { cn } from "@/lib/utils";

export interface DoctorCard {
  id: string;
  name: string;
  role: string;
  photo: string;
}

/**
 * Specialist cards on soft studio grey with the name over a dark fade. One card is raised; hovering or focusing a card
 * raises it, and the arrows step through them.
 */
export function DoctorCardRow({ doctors, children }: { doctors: DoctorCard[]; children: React.ReactNode }) {
  const [active, setActive] = useState(Math.floor((doctors.length - 1) / 2));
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

      <ul
        className={cn(
          "mt-12 grid gap-5 sm:grid-cols-2 lg:mt-16 lg:items-center lg:gap-4",
          doctors.length >= 4 ? "lg:grid-cols-4" : doctors.length === 3 ? "lg:grid-cols-3" : "lg:max-w-3xl",
        )}
      >
        {doctors.map((d, i) => {
          const on = i === active;
          return (
            <li key={d.id} onMouseEnter={() => setActive(i)} className="relative">
              <Link
                href="/doctors"
                onFocus={() => setActive(i)}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "group relative block aspect-[4/5] overflow-hidden rounded-[1.25rem] bg-gradient-to-b from-[#efeeea] to-[#d9d7d0] ring-1 ring-ink/5 transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peacock",
                  on && "lg:z-10 lg:-translate-y-3 lg:scale-[1.06] lg:shadow-[0_30px_60px_-30px_rgb(28_39_64/0.55)]",
                )}
              >
                <SiteImage src={d.photo} alt={d.name} fill sizes="(min-width: 1024px) 20rem, (min-width: 640px) 50vw, 100vw" className="object-cover object-top" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink via-ink/75 to-transparent px-5 pb-5 pt-20">
                  <p className="font-display text-lg font-semibold text-white">{d.name}</p>
                  <p className="mt-0.5 text-sm text-white/70">{d.role}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
