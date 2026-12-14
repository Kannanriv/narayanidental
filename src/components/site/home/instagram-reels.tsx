"use client";

import { ArrowRight, Instagram } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { reelEmbedUrl } from "@/lib/instagram";
import { AccentText } from "./accent";

/**
 * The clinic's own Instagram reels, played in place through Instagram's official embed. Embeds load lazily as
 * the rail scrolls into view; the rail scrolls sideways with snap, plus arrows on wide screens.
 */
export function InstagramReels({ codes, handle, profileUrl }: { codes: string[]; handle: string | null; profileUrl: string | null }) {
  const rail = useRef<HTMLUListElement>(null);
  const section = useRef<HTMLElement>(null);
  // Players start only after the page has loaded and once the section is near the screen.
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = section.current;
    if (!el || near) return;
    let io: IntersectionObserver | null = null;
    const watch = () => {
      io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          io?.disconnect();
        }
      }, { rootMargin: "200px 0px" });
      io.observe(el);
    };
    if (document.readyState === "complete") watch();
    else window.addEventListener("load", watch, { once: true });
    return () => {
      window.removeEventListener("load", watch);
      io?.disconnect();
    };
  }, [near]);
  const step = (dir: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    const card = el.querySelector("li");
    el.scrollBy({ left: dir * ((card?.clientWidth ?? 340) + 20), behavior: "smooth" });
  };
  const name = handle ? `@${handle}` : "Instagram";

  return (
    <section ref={section} aria-labelledby="reels-heading" className="pb-16 pt-12 sm:pb-24 sm:pt-16">
      <div className="container-page flex flex-wrap items-end justify-between gap-5 sm:gap-6">
        <div className="max-w-xl">
          <p className="text-sm font-medium text-muted">(real patients, real team)</p>
          <h2 id="reels-heading" className="mt-3 text-balance font-display text-4xl font-semibold leading-[1] tracking-[-0.045em] sm:text-6xl">
            <AccentText text="Meet us *before you visit*" />
          </h2>
          <p className="mt-5 hidden max-w-md leading-relaxed text-ink-soft sm:block">Reels from our chair in Hosur: real cases, honest tips and the team who will look after you.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="hidden gap-2 lg:flex">
            {([-1, 1] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => step(d)}
                aria-label={d < 0 ? "Previous reels" : "Next reels"}
                className="grid size-12 place-items-center rounded-full ring-1 ring-ink/15 transition-colors hover:bg-ink hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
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
              className="inline-flex items-center gap-2.5 rounded-full bg-ink py-2 pl-2 pr-5 text-sm font-semibold text-white transition-colors hover:bg-peacock focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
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
        className="mt-8 flex snap-x sm:mt-10 snap-mandatory gap-5 overflow-x-auto scroll-smooth px-[max(1rem,calc((100%-76rem)/2+2rem))] scroll-px-[max(1rem,calc((100%-76rem)/2+2rem))] pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {codes.map((code, i) => (
          <li key={code} className="w-[min(21rem,calc(100vw-2rem))] shrink-0 snap-start">
            <div className="relative overflow-hidden rounded-[1.5rem] bg-white shadow-[0_24px_50px_-30px_rgb(28_39_64/0.45)] ring-1 ring-line">
              <span aria-hidden className="absolute inset-0 grid place-items-center">
                <Instagram className="size-8 text-ink/15 motion-safe:animate-pulse" />
              </span>
              <ReelFrame code={code} rail={rail} active={near} title={`Reel ${i + 1} of ${codes.length} from ${name}`} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * One Instagram player, created once the section is active and its card is visible inside the rail (cards further
 * along stay empty until the visitor slides to them), so nobody pays for players they never see.
 */
function ReelFrame({ code, title, rail, active }: { code: string; title: string; rail: React.RefObject<HTMLUListElement | null>; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || !active || show) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShow(true);
          io.disconnect();
        }
      },
      { root: rail.current, rootMargin: "0px 10%" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [active, show, rail]);

  return (
    <div ref={ref} className="relative h-[36.75rem]">
      {show && (
        <iframe
          src={reelEmbedUrl(code)}
          title={title}
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
          allowFullScreen
          scrolling="no"
          className="block size-full border-0"
        />
      )}
    </div>
  );
}
