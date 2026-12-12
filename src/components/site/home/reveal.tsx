"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Whether a block starts hidden (to fade up when scrolled into view) or simply shown.
 * Content is only ever hidden when it can come back: an observer exists, motion is allowed,
 * and the block is below the fold. Server HTML is always "shown", so no-JS visitors see everything.
 */
export function revealInitialState(o: { hasObserver: boolean; reducedMotion: boolean; inViewport: boolean }): "pending" | "shown" {
  return o.hasObserver && !o.reducedMotion && !o.inViewport ? "pending" : "shown";
}

export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li";
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const state = revealInitialState({
      hasObserver: typeof IntersectionObserver !== "undefined",
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      inViewport: rect.top < window.innerHeight && rect.bottom > 0,
    });
    if (state === "shown") return;
    el.dataset.reveal = "pending";
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          el.dataset.reveal = "shown";
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      data-reveal="shown"
      className={cn(className)}
      style={delay ? ({ "--reveal-delay": `${delay}ms` } as React.CSSProperties) : undefined}
    >
      {children}
    </Tag>
  );
}
