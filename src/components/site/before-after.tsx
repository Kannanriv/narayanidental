"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { SiteImage } from "./site-image";

/**
 * Before/after comparison. A native range input drives the reveal, so it works with arrow keys,
 * touch and screen readers. Drag anywhere on the image.
 */
export function BeforeAfter({
  before,
  after,
  title,
  sizes = "(min-width: 1024px) 40vw, 100vw",
  className,
}: {
  before: string;
  after: string;
  title: string;
  sizes?: string;
  className?: string;
}) {
  const [pos, setPos] = useState(50);
  const id = useId();
  return (
    <div className={cn("relative aspect-[4/3] select-none overflow-hidden rounded-[var(--radius-card)] bg-mist has-[input:focus-visible]:ring-3 has-[input:focus-visible]:ring-peacock has-[input:focus-visible]:ring-offset-2", className)}>
      <SiteImage src={after} alt={`${title}, after treatment`} fill sizes={sizes} className="object-cover" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
        <SiteImage src={before} alt={`${title}, before treatment`} fill sizes={sizes} className="object-cover" />
      </div>
      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-ink/75 px-2.5 py-1 text-xs font-semibold text-white">Before</span>
      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-ink">After</span>
      <div className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_0_1px_rgb(28_39_64/0.15)]" style={{ left: `${pos}%` }} aria-hidden>
        <span className="absolute left-1/2 top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-peacock shadow-lift">
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 7-5 5 5 5M15 7l5 5-5 5" />
          </svg>
        </span>
      </div>
      <label htmlFor={id} className="sr-only">
        Compare before and after: {title}
      </label>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
        aria-valuetext={`${pos}% before`}
        className="absolute inset-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}
