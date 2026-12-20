"use client";

import { useRef, useState, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import Image, { type StaticImageData } from "next/image";
import { Check, Move3d } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Scene3D } from "./care-3d";
import rct0 from "@/assets/home/rct/rct-0.webp";
import rct1 from "@/assets/home/rct/rct-1.webp";
import rct2 from "@/assets/home/rct/rct-2.webp";
import rct3 from "@/assets/home/rct/rct-3.webp";
import rct4 from "@/assets/home/rct/rct-4.webp";
import rct5 from "@/assets/home/rct/rct-5.webp";
import rct6 from "@/assets/home/rct/rct-6.webp";
import rct7 from "@/assets/home/rct/rct-7.webp";
import rct8 from "@/assets/home/rct/rct-8.webp";

// three.js only loads when a 3D story is opened, never with the page.
const Care3D = dynamic(() => import("./care-3d"), { ssr: false, loading: () => null });

type StoryId = "pain" | "missing" | "crooked" | "checkup";

/** A photoreal root canal, frame by frame: same tooth, camera and light throughout (the clinic's 3D render). */
const RCT: [StaticImageData, string][] = [
  [rct0, "Decay has reached the nerve"],
  [rct1, "A small opening is made"],
  [rct2, "The infected pulp is removed"],
  [rct3, "Each canal is cleaned to the tip"],
  [rct4, "Clean, empty canals"],
  [rct5, "Rinsed and disinfected"],
  [rct6, "Canals filled and sealed"],
  [rct7, "The core is built back up"],
  [rct8, "Crowned. Your tooth is saved"],
];

/** Live 3D stories: [caption, step (0 problem · 1 what we do · 2 result)] per frame. */
const LIVE: Record<Scene3D, [string, number][]> = {
  missing: [
    ["A gap where a tooth was", 0],
    ["A titanium post goes into the bone", 1],
    ["An abutment is fitted on top", 1],
    ["A crown that looks natural", 2],
  ],
  crooked: [
    ["Crowded, crooked teeth", 0],
    ["A clear aligner is fitted", 1],
    ["Teeth move a little at a time", 1],
    ["Almost there", 1],
    ["A straight, even smile", 2],
  ],
  checkup: [
    ["Tartar builds up at the gum line", 0],
    ["Tartar is gently removed", 1],
    ["Teeth are polished", 1],
    ["Clean teeth, calm gums", 2],
  ],
};

type Frame = { caption: string; step: number; ms: number; img?: StaticImageData };

const framesFor = (id: StoryId): Frame[] =>
  id === "pain"
    ? RCT.map(([img, caption], i) => ({ img, caption, step: i === 0 ? 0 : i === RCT.length - 1 ? 2 : 1, ms: i === 0 || i === RCT.length - 1 ? 2800 : 1500 }))
    : LIVE[id].map(([caption, step]) => ({ caption, step, ms: step === 1 ? 2600 : 3000 }));

/**
 * One large picture that plays the story for a concern: the problem, what we do, the result.
 * It plays on its own (progress bars like a story), pauses while hovered, and can be tapped,
 * swiped or arrowed through; once the visitor takes over, it stays where they put it.
 * Tooth pain is a photoreal render sequence; the others are live 3D scenes that can be turned.
 */
export function CareStory({ id, labels }: { id: StoryId; labels: readonly string[] }) {
  const frames = framesFor(id);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const x0 = useRef<number | null>(null);
  const f = frames[at] ?? frames[0];
  const live = id !== "pain";
  const lastStep = labels.length - 1;

  const go = (i: number) => {
    setHeld(true);
    setAt(Math.max(0, Math.min(frames.length - 1, i)));
  };

  return (
    <figure
      className="group relative flex h-full min-h-[24rem] touch-pan-y select-none flex-col overflow-hidden rounded-[1.75rem] bg-[radial-gradient(80%_70%_at_50%_50%,#1f2433,#111623)] p-5 sm:min-h-[30rem] sm:p-7"
      onPointerDown={(e) => {
        // Dragging the 3D model turns it; only swipes on the photo change the frame.
        x0.current = live ? null : e.clientX;
      }}
      onPointerUp={(e) => {
        if (x0.current === null) return;
        const dx = e.clientX - x0.current;
        x0.current = null;
        if (Math.abs(dx) > 40) go(at + (dx < 0 ? 1 : -1));
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(at + 1);
        if (e.key === "ArrowLeft") go(at - 1);
      }}
    >
      {/* Story bars: one per step; a step with several frames fills in parts. */}
      <div className="relative z-[1] flex gap-2" role="group" aria-label="Steps">
        {labels.map((label, i) => {
          const ks = frames.flatMap((x, k) => (x.step === i ? [k] : []));
          const pos = ks.indexOf(at);
          const from = i < f.step ? 1 : i > f.step ? 0 : pos / ks.length;
          const to = i < f.step ? 1 : i > f.step ? 0 : (pos + 1) / ks.length;
          const playing = !held && i === f.step;
          return (
            <button
              key={label}
              type="button"
              onClick={() => go(ks[0] ?? 0)}
              aria-current={i === f.step ? "step" : undefined}
              className="min-w-0 flex-1 rounded-lg pb-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
            >
              <span className="relative block h-1 overflow-hidden rounded-full bg-white/15">
                <span
                  key={`${id}-${at}-${held}`}
                  onAnimationEnd={() => setAt((a) => (a + 1) % frames.length)}
                  style={
                    {
                      "--a": from,
                      "--b": to,
                      transform: `scaleX(${playing ? from : to})`,
                      animationDuration: `${f.ms}ms`,
                      animationTimingFunction: "linear",
                      animationFillMode: "forwards",
                    } as CSSProperties
                  }
                  className={cn(
                    "absolute inset-0 origin-left rounded-full group-hover:[animation-play-state:paused]",
                    i === lastStep ? "bg-success" : "bg-marigold",
                    playing && "motion-safe:[animation-name:storyFill]",
                  )}
                />
              </span>
              <span className={cn("mt-2.5 block truncate text-[0.7rem] font-semibold uppercase tracking-[0.12em] transition-colors sm:text-xs", i === f.step ? "text-white" : "text-white/45")}>
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* The picture */}
      {live ? (
        <div className="relative -mx-5 flex-1 sm:-mx-7">
          <div className="absolute inset-0">
            <Care3D scene={id as Scene3D} at={at} />
          </div>
          <span className="pointer-events-none absolute bottom-1 right-5 inline-flex items-center gap-1.5 text-[0.7rem] font-medium text-white/45 sm:right-7">
            <Move3d className="size-3.5" aria-hidden />
            Drag to turn
          </span>
        </div>
      ) : (
        <div className="grid flex-1 place-items-center py-4 sm:py-6">
          <div className="relative aspect-[504/334] w-full [mask-composite:intersect] [mask-image:linear-gradient(to_bottom,transparent,#000_16%,#000_84%,transparent),linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)]">
            {frames.map((x, k) =>
              x.img ? (
                <Image
                  key={x.caption}
                  src={x.img}
                  alt=""
                  aria-hidden
                  fill
                  sizes="(min-width: 1024px) 34rem, 92vw"
                  className={cn("object-cover transition-opacity duration-700 ease-out", k === at ? "opacity-100" : "opacity-0")}
                  draggable={false}
                />
              ) : null,
            )}
          </div>
        </div>
      )}

      <figcaption aria-live="polite" className="relative z-[1] flex items-center justify-center gap-2 text-center font-display text-lg font-semibold tracking-[-0.01em] text-white sm:text-xl">
        {f.step === lastStep && (
          <span className="grid size-6 place-items-center rounded-full bg-success text-white">
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
          </span>
        )}
        {f.caption}
      </figcaption>
    </figure>
  );
}
