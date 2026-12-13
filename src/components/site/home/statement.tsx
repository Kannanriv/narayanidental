"use client";

import Image from "next/image";
import { useEffect, useRef, type CSSProperties } from "react";
import { Phone } from "lucide-react";

type Token = string | { img: string; alt: string };

/**
 * Editorial statement whose words light up one by one as the section scrolls through the screen, with small photos
 * set between the words. Server HTML and reduced motion show it fully lit (--p defaults to 1).
 */
export function Statement({ tokens, aside, phone, tel }: { tokens: Token[]; aside: string; phone: string; tel: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const words = tokens.filter((t) => typeof t === "string").length;

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 when the block's top reaches 85% of the screen, 1 when its bottom passes 45%.
      const p = (vh * 0.85 - r.top) / (r.height + vh * 0.4);
      el.style.setProperty("--p", String(Math.min(1.05, Math.max(0, p))));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  let w = 0;
  return (
    <section aria-label="Our approach" className="py-20 sm:py-32">
      <div className="container-page">
        <div ref={ref}>
          <p className="max-w-5xl text-balance font-display text-[2rem] font-semibold leading-[1.12] tracking-[-0.035em] text-ink sm:text-[3.4rem] lg:text-[4.1rem]">
            {tokens.map((t, i) => {
              if (typeof t === "string") {
                const style = { "--i": String(w++ / words) } as CSSProperties;
                return (
                  <span key={i} className="reveal-word" style={style}>
                    {t}{" "}
                  </span>
                );
              }
              return (
                <span key={i} className="relative mx-1 inline-block h-[0.82em] w-[1.5em] translate-y-[0.08em] overflow-hidden rounded-[0.35em] align-baseline sm:mx-2">
                  <Image src={t.img} alt={t.alt} fill sizes="8rem" className="object-cover" />
                </span>
              );
            })}
          </p>
        </div>
        <div className="mt-12 grid gap-6 sm:ml-auto sm:max-w-md">
          <p className="leading-relaxed text-ink-soft">{aside}</p>
          <a href={tel} className="inline-flex items-center gap-3 font-semibold text-peacock underline-offset-4 hover:underline">
            <span className="h-px w-10 bg-peacock/40" aria-hidden />
            <Phone className="size-4" aria-hidden />
            {phone}
          </a>
        </div>
      </div>
    </section>
  );
}
