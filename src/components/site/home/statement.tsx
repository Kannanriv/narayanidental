"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { LogoMark } from "@/components/ui/logo";

export interface StatementLine {
  /** Words of the line; the line with `accent` is set in copper. */
  words: string;
  accent?: boolean;
  /** Something set before the first word (the logo) or after the last (a round photo). */
  lead?: "logo";
  trail?: { img: StaticImageData; alt: string };
  /** Indent the line on large screens, for the staggered editorial rag. */
  indent?: boolean;
}

export interface FloatPhoto {
  img: StaticImageData | string;
  alt: string;
  /** Position class for large screens, e.g. "left-[22%] -top-4". */
  at: string;
  /** Parallax depth: px the photo drifts across the scroll. Negative drifts up. */
  depth: number;
  size: string;
}

/**
 * Editorial statement whose words light up one by one as the section scrolls through the screen. Small photos float
 * around the words and drift at their own depth. Server HTML and reduced motion show everything lit and still.
 */
export function Statement({
  lines,
  floats,
  aside,
  label,
  phone,
  tel,
}: {
  lines: StatementLine[];
  floats: FloatPhoto[];
  aside: string;
  label: string;
  phone: string;
  tel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const total = lines.reduce((n, l) => n + l.words.split(" ").length, 0);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let last = "";
    let listening = false;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the block's top reaches 85% of the screen, 1 when its bottom passes 45%.
      const p = (vh * 0.85 - r.top) / (r.height + vh * 0.4);
      const v = Math.min(1.05, Math.max(0, p)).toFixed(3);
      if (v !== last) {
        last = v;
        el.style.setProperty("--p", v);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    const listen = (on: boolean) => {
      if (on === listening) return;
      listening = on;
      if (on) {
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("resize", onScroll);
        onScroll();
      } else {
        window.removeEventListener("scroll", onScroll);
        window.removeEventListener("resize", onScroll);
      }
    };
    update();
    // Only do the per-frame work while the statement is on (or about to come on) screen.
    const io = new IntersectionObserver(([e]) => listen(e.isIntersecting), { rootMargin: "25% 0px" });
    io.observe(el);
    return () => {
      io.disconnect();
      listen(false);
      cancelAnimationFrame(raf);
    };
  }, []);

  let w = 0;
  const word = (text: string, key: string): ReactNode => {
    const style = { "--i": String(w++ / total) } as CSSProperties;
    return (
      <span key={key} className="reveal-word" style={style}>
        {text}{" "}
      </span>
    );
  };

  return (
    <section aria-label="Our approach" className="py-20 sm:py-32">
      <div ref={ref} className="container-page relative">
        {floats.map((f, i) => (
          <span
            key={i}
            aria-hidden
            className={`statement-float absolute hidden overflow-hidden rounded-2xl shadow-[0_18px_40px_-20px_rgb(28_39_64/0.45)] lg:block ${f.at} ${f.size}`}
            style={{ "--depth": `${f.depth}px` } as CSSProperties}
          >
            <Image src={f.img} alt={f.alt} fill sizes="10rem" className="object-cover" />
          </span>
        ))}

        <p className="relative max-w-6xl font-display text-[2.2rem] font-semibold leading-[1.1] tracking-[-0.04em] text-ink sm:text-[3.6rem] lg:pt-16 lg:text-[4.6rem]">
          {lines.map((l, li) => (
            <span key={li} className={`block ${l.indent ? "lg:pl-[11%]" : ""} ${l.accent ? "text-[#c46a2e]" : ""}`}>
              {l.lead === "logo" && (
                <span className="mr-3 inline-block translate-y-[0.1em] align-baseline sm:mr-5">
                  <LogoMark size={64} className="h-[0.9em] w-auto" />
                </span>
              )}
              {l.words.split(" ").map((t, ti) => word(t, `${li}-${ti}`))}
              {l.trail && (
                <span className="relative ml-1 inline-block size-[0.95em] translate-y-[0.14em] overflow-hidden rounded-full align-baseline ring-4 ring-cream">
                  <Image src={l.trail.img} alt={l.trail.alt} fill sizes="6rem" className="object-cover" />
                </span>
              )}
            </span>
          ))}
        </p>

        <div className="mt-12 grid gap-6 sm:ml-auto sm:mt-16 sm:max-w-sm lg:mr-[2%]">
          <p className="leading-relaxed text-ink-soft">{aside}</p>
          <div>
            <p className="flex items-center gap-3 text-sm text-muted">
              <span className="h-px w-10 bg-[#c46a2e]/60" aria-hidden />
              {label}
            </p>
            <a href={tel} className="mt-2 inline-block font-display text-2xl font-semibold tracking-tight text-[#c46a2e] underline decoration-[#c46a2e]/40 underline-offset-[6px] hover:decoration-[#c46a2e] sm:ml-[3.25rem]">
              {phone}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
