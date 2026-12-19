"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import Image, { type StaticImageData } from "next/image";
import { Check } from "lucide-react";
import rct0 from "@/assets/home/rct/rct-0.webp";
import rct1 from "@/assets/home/rct/rct-1.webp";
import rct2 from "@/assets/home/rct/rct-2.webp";
import rct3 from "@/assets/home/rct/rct-3.webp";
import rct4 from "@/assets/home/rct/rct-4.webp";
import rct5 from "@/assets/home/rct/rct-5.webp";
import rct6 from "@/assets/home/rct/rct-6.webp";
import rct7 from "@/assets/home/rct/rct-7.webp";
import rct8 from "@/assets/home/rct/rct-8.webp";
import { cn } from "@/lib/utils";

type StoryId = "pain" | "missing" | "crooked" | "checkup";

// Palette for the little diagrams (kept soft so they read as illustrations, not X-rays).
const C = {
  tooth: "#fbfaf6",
  toothLine: "#c6ccd8",
  gum: "#eaa9ad",
  gumLine: "#d98d93",
  bone: "#f2e6cf",
  pulp: "#e05a5a",
  decay: "#7a5636",
  fill: "#e0884a",
  metal: "#a8aeb8",
  metalLine: "#868c96",
  plaque: "#d9b25a",
  good: "#12715b",
  ink: "#2d3e61",
};

const TOOTH =
  "M30 22C30 9 45 5 52 11C56 14 64 14 68 11C75 5 90 9 90 22C90 42 88 58 86 68L81 118C80 126 71 126 70 118L65 82C63 76 57 76 55 82L50 118C49 126 40 126 39 118L34 68C32 58 30 42 30 22Z";
function Gum({ gap = false }: { gap?: boolean }) {
  return (
    <>
      <path d="M0 88H120V140H0Z" fill={C.bone} />
      {gap ? (
        <path d="M0 74Q14 70 22 78Q60 96 98 78Q106 70 120 74V92H0Z" fill={C.gum} stroke={C.gumLine} strokeWidth={1} />
      ) : (
        <path d="M0 72Q18 66 30 74Q60 90 90 74Q102 66 120 72V92H0Z" fill={C.gum} stroke={C.gumLine} strokeWidth={1} />
      )}
    </>
  );
}

function Tooth({ children }: { children?: ReactNode }) {
  return (
    <>
      <path d={TOOTH} fill={C.tooth} stroke={C.toothLine} strokeWidth={1.5} />
      {children}
    </>
  );
}

function Badge() {
  return (
    <g transform="translate(96 14)">
      <circle r={10} fill={C.good} />
      <path d="M-4.5 0.5l3 3 6-6" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Sparkle({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} d="M0-6L1.5-1.5 6 0 1.5 1.5 0 6-1.5 1.5-6 0-1.5-1.5Z" fill={C.fill} />;
}

/** Front teeth for the braces / aligner story. `tilt` and `dy` move each tooth out of line. */
function FrontTeeth({ tilt, dy, tray = false }: { tilt: [number, number, number, number]; dy: [number, number, number, number]; tray?: boolean }) {
  const xs = [22, 46, 74, 98];
  return (
    <g transform="translate(0 30)">
      <path d="M0 26Q60 6 120 26V-40H0Z" fill={C.gum} stroke={C.gumLine} strokeWidth={1} />
      {xs.map((x, i) => (
        <rect
          key={x}
          x={x - 11}
          y={22 + dy[i]}
          width={22}
          height={46}
          rx={9}
          transform={`rotate(${tilt[i]} ${x} ${44 + dy[i]})`}
          fill={C.tooth}
          stroke={C.toothLine}
          strokeWidth={1.5}
        />
      ))}
      {tray && <rect x={7} y={18} width={106} height={56} rx={14} fill="#bfe3ff" fillOpacity={0.28} stroke="#7fb8e6" strokeWidth={1.2} strokeDasharray="3 3" />}
    </g>
  );
}

const STORIES: Partial<Record<StoryId, { caption: string; art: ReactNode }[]>> = {
  missing: [
    {
      caption: "A gap where a tooth was",
      art: (
        <>
          <Gum gap />
          <path d="M-14 22C-14 10 -2 6 4 10V118H-10Z" fill={C.tooth} stroke={C.toothLine} strokeWidth={1.5} />
          <path d="M134 22C134 10 122 6 116 10V118H130Z" fill={C.tooth} stroke={C.toothLine} strokeWidth={1.5} />
          <path d={TOOTH} fill="none" stroke={C.toothLine} strokeWidth={1.5} strokeDasharray="4 4" transform="translate(0 4)" />
        </>
      ),
    },
    {
      caption: "A titanium post in the bone",
      art: (
        <>
          <Gum gap />
          <path d="M-14 22C-14 10 -2 6 4 10V118H-10Z" fill={C.tooth} stroke={C.toothLine} strokeWidth={1.5} />
          <path d="M134 22C134 10 122 6 116 10V118H130Z" fill={C.tooth} stroke={C.toothLine} strokeWidth={1.5} />
          <path d="M51 80H69L66 124Q60 132 54 124Z" fill={C.metal} stroke={C.metalLine} strokeWidth={1} />
          {[88, 96, 104, 112, 120].map((y) => (
            <path key={y} d={`M51 ${y}H69`} stroke="#fff" strokeOpacity={0.6} strokeWidth={1.6} />
          ))}
        </>
      ),
    },
    {
      caption: "A crown that looks natural",
      art: (
        <>
          <Gum gap />
          <path d="M-14 22C-14 10 -2 6 4 10V118H-10Z" fill={C.tooth} stroke={C.toothLine} strokeWidth={1.5} />
          <path d="M134 22C134 10 122 6 116 10V118H130Z" fill={C.tooth} stroke={C.toothLine} strokeWidth={1.5} />
          <path d="M51 80H69L66 124Q60 132 54 124Z" fill={C.metal} stroke={C.metalLine} strokeWidth={1} />
          <path d="M54 62H66L68 80H52Z" fill="#c7ccd4" stroke={C.metalLine} strokeWidth={1} />
          <path d="M32 26C32 13 46 9 52 15C56 18 64 18 68 15C74 9 88 13 88 26C88 44 84 58 80 66H40C36 58 32 44 32 26Z" fill={C.tooth} stroke={C.toothLine} strokeWidth={1.5} />
          <Badge />
        </>
      ),
    },
  ],
  crooked: [
    { caption: "Crowded, crooked teeth", art: <FrontTeeth tilt={[-12, 9, -7, 14]} dy={[6, -2, 8, 2]} /> },
    { caption: "Gently guided into place", art: <FrontTeeth tilt={[-5, 4, -3, 6]} dy={[3, 0, 3, 1]} tray /> },
    {
      caption: "A straight, confident smile",
      art: (
        <>
          <FrontTeeth tilt={[0, 0, 0, 0]} dy={[0, 0, 0, 0]} />
          <Sparkle x={108} y={114} />
          <Sparkle x={14} y={118} s={0.7} />
          <path d="M28 122Q60 138 92 122" fill="none" stroke={C.ink} strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" />
        </>
      ),
    },
  ],
  checkup: [
    {
      caption: "Plaque builds up quietly",
      art: (
        <>
          <Gum />
          <Tooth>
            <path d="M34 66Q44 58 52 68Q58 60 66 68Q74 58 86 66L85 74Q60 82 35 74Z" fill={C.plaque} fillOpacity={0.85} />
            <circle cx={44} cy={44} r={3} fill={C.plaque} fillOpacity={0.7} />
            <circle cx={78} cy={40} r={2.5} fill={C.plaque} fillOpacity={0.7} />
          </Tooth>
        </>
      ),
    },
    {
      caption: "Cleaned and polished",
      art: (
        <>
          <Gum />
          <Tooth>
            <path d="M34 66Q44 62 52 68Q58 64 66 68Q74 62 86 66L85 72Q60 78 35 72Z" fill={C.plaque} fillOpacity={0.3} />
          </Tooth>
          <circle cx={26} cy={30} r={5} fill="#bfe3ff" />
          <circle cx={96} cy={44} r={4} fill="#bfe3ff" />
          <circle cx={100} cy={26} r={2.5} fill="#bfe3ff" />
          <circle cx={20} cy={52} r={3} fill="#bfe3ff" />
        </>
      ),
    },
    {
      caption: "Healthy, fresh and checked",
      art: (
        <>
          <Gum />
          <Tooth />
          <Sparkle x={42} y={34} />
          <Sparkle x={74} y={46} s={0.7} />
          <Badge />
        </>
      ),
    },
  ],
};


/**
 * A photoreal root canal, frame by frame: same tooth, camera and light throughout
 * (the clinic's own 3D render sequence).
 */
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

type Frame = { caption: string; step: number; ms: number; art?: ReactNode; img?: StaticImageData };

const framesFor = (id: StoryId): Frame[] =>
  id === "pain"
    ? RCT.map(([img, caption], i) => ({ img, caption, step: i === 0 ? 0 : i === RCT.length - 1 ? 2 : 1, ms: i === 0 || i === RCT.length - 1 ? 2800 : 1500 }))
    : (STORIES[id] ?? []).map((f, i) => ({ ...f, step: i, ms: 3400 }));

/**
 * One large picture that plays the story for a concern: the problem, what we do, the result.
 * It plays on its own (progress bars like a story), pauses while hovered, and can be tapped,
 * swiped or arrowed through; once the visitor takes over, it stays where they put it.
 */
export function CareStory({ id, labels }: { id: StoryId; labels: readonly string[] }) {
  const frames = framesFor(id);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const x0 = useRef<number | null>(null);
  const f = frames[at] ?? frames[0];
  const photo = !!f.img;
  const lastStep = labels.length - 1;

  const go = (i: number) => {
    setHeld(true);
    setAt(Math.max(0, Math.min(frames.length - 1, i)));
  };

  return (
    <figure
      className={cn(
        "group relative flex h-full touch-pan-y select-none flex-col overflow-hidden rounded-[1.75rem] p-5 sm:p-7",
        photo
          ? "bg-[radial-gradient(80%_70%_at_50%_50%,#1f2433,#111623)]"
          : "bg-[radial-gradient(70%_60%_at_50%_55%,#ffffff,transparent_70%),linear-gradient(160deg,#eef1f7,#e4e8f1)]",
      )}
      onPointerDown={(e) => {
        x0.current = e.clientX;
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
              <span className={cn("relative block h-1 overflow-hidden rounded-full", photo ? "bg-white/15" : "bg-ink/10")}>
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
              <span
                className={cn(
                  "mt-2.5 block truncate text-[0.7rem] font-semibold uppercase tracking-[0.12em] transition-colors sm:text-xs",
                  i === f.step ? (photo ? "text-white" : "text-ink") : photo ? "text-white/45" : "text-muted",
                )}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* The picture: all frames stacked, crossfading */}
      {photo ? (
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
      ) : (
        <div className="relative mx-auto my-4 aspect-[120/140] w-full max-w-[13rem] flex-1 sm:my-6 sm:max-w-[16rem]">
          <div aria-hidden className="absolute inset-x-[4%] bottom-[2%] h-[10%] rounded-[50%] bg-ink/10 blur-md" />
          {frames.map((x, k) => (
            <svg
              key={x.caption}
              viewBox="0 0 120 140"
              aria-hidden
              className={cn(
                "absolute inset-0 size-full transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] [filter:drop-shadow(0_14px_18px_rgb(28_39_64/0.18))]",
                k === at ? "scale-100 opacity-100" : k < at ? "-translate-x-6 scale-95 opacity-0" : "translate-x-6 scale-95 opacity-0",
              )}
            >
              <defs>
                <clipPath id={`care-${id}-${k}`}>
                  <rect width={120} height={140} rx={18} />
                </clipPath>
              </defs>
              <g clipPath={`url(#care-${id}-${k})`}>{x.art}</g>
            </svg>
          ))}
        </div>
      )}

      <figcaption
        aria-live="polite"
        className={cn(
          "flex items-center justify-center gap-2 text-center font-display text-lg font-semibold tracking-[-0.01em] sm:text-xl",
          photo ? "text-white" : "text-ink",
        )}
      >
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
