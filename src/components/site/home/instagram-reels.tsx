"use client";

import { ArrowRight, Instagram } from "lucide-react";
import { useRef } from "react";
import { reelEmbedUrl } from "@/lib/instagram";
import { AccentText } from "./accent";

/**
 * The clinic's own Instagram reels, played in place through Instagram's official embed. Embeds load lazily as
 * the rail scrolls into view; the rail scrolls sideways with snap, plus arrows on wide screens.
 */
export function InstagramReels({ codes, handle, profileUrl }: { codes: string[]; handle: string | null; profileUrl: string | null }) {
  const rail = useRef<HTMLUListElement>(null);
  const step = (dir: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    const card = el.querySelector("li");
    el.scrollBy({ left: dir * ((card?.clientWidth ?? 340) + 20), behavior: "smooth" });
  };
  const name = handle ? `@${handle}` : "Instagram";

  return (
    <section aria-labelledby="reels-heading" className="py-20 sm:py-28">
      <div className="container-page flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-white/50">(on instagram)</p>
          <h2 id="reels-heading" className="mt-3 text-balance font-display text-5xl font-semibold leading-[1] tracking-[-0.045em] sm:text-7xl">
            <AccentText text="Straight from *the clinic*" tone="dark" />
          </h2>
          <p className="mt-5 max-w-md leading-relaxed text-white/65">Short reels from our team: tips, real cases and a look inside the clinic.</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden gap-2 lg:flex">
            {([-1, 1] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => step(d)}
                aria-label={d < 0 ? "Previous reels" : "Next reels"}
                className="grid size-12 place-items-center rounded-full ring-1 ring-white/20 transition-colors hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
              >
                <ArrowRight className={d < 0 ? "size-4 rotate-180" : "size-4"} aria-hidden />
              </button>
            ))}
          </div>
          {profileUrl && (
            <a
              href={profileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 rounded-full bg-white py-2 pl-2 pr-5 text-sm font-semibold text-ink transition-colors hover:bg-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
            >
              <span className="grid size-8 place-items-center rounded-full bg-gradient-to-tr from-[#f9a03f] via-[#e1306c] to-[#833ab4] text-white">
                <Instagram className="size-4" aria-hidden />
              </span>
              Follow {name}
              <span className="sr-only">(opens Instagram)</span>
            </a>
          )}
        </div>
      </div>

      <ul
        ref={rail}
        aria-label={`Reels from ${name}`}
        className="mt-12 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-[max(1rem,calc((100%-76rem)/2+2rem))] scroll-px-[max(1rem,calc((100%-76rem)/2+2rem))] pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {codes.map((code, i) => (
          <li key={code} className="w-[min(21rem,calc(100vw-2rem))] shrink-0 snap-start">
            <div className="relative overflow-hidden rounded-[1.5rem] bg-white/[0.06] shadow-[0_24px_60px_-30px_rgb(0_0_0/0.7)] ring-1 ring-white/10">
              <span aria-hidden className="absolute inset-0 grid place-items-center">
                <Instagram className="size-8 text-white/25 motion-safe:animate-pulse" />
              </span>
              <iframe
                src={reelEmbedUrl(code)}
                title={`Reel ${i + 1} of ${codes.length} from ${name}`}
                loading="lazy"
                allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                allowFullScreen
                scrolling="no"
                className="relative block h-[36.75rem] w-full border-0"
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
