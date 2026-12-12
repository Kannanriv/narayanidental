"use client";

import { useEffect, useRef, useState } from "react";
import { parseCount } from "./count";

/** Counts up to a stat once it scrolls into view. Server HTML and reduced motion show the final value. */
export function CountUp({ value }: { value: string }) {
  const parsed = parseCount(value);
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<string>(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || !parsed || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return; // already visible: don't flicker
    const fmt = (n: number) => `${parsed.prefix}${n.toLocaleString("en-IN")}${parsed.suffix}`;
    setShown(fmt(0));
    let raf = 0;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const start = performance.now();
        const tick = (t: number) => {
          const p = Math.min(1, (t - start) / 1200);
          const eased = 1 - Math.pow(1 - p, 3);
          setShown(p < 1 ? fmt(Math.round(parsed.number * eased)) : value);
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
    // parsed is derived from value
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span ref={ref} className="tabular">
      {shown}
    </span>
  );
}
