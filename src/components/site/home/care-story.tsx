"use client";

import { useRef, useState, type ReactNode } from "react";
import { Check } from "lucide-react";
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
const PULP =
  "M47 34Q60 28 73 34L72 56Q70 62 73 70L76 112L73 113L67 74Q62 66 60 66Q58 66 53 74L47 113L44 112L47 70Q50 62 48 56Z";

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

const STORIES: Record<StoryId, { caption: string; art: ReactNode }[]> = {
  pain: [
    {
      caption: "Decay reaches the nerve",
      art: (
        <>
          <Gum />
          <Tooth>
            <path d={PULP} fill={C.pulp} className="motion-safe:animate-pulse" />
            <path d="M58 12Q66 10 68 18Q70 28 64 36Q58 30 56 22Q54 16 58 12Z" fill={C.decay} />
          </Tooth>
          <path d="M100 30l-6 6h6l-6 7" fill="none" stroke={C.pulp} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <path d="M16 34l6 5h-6l6 6" fill="none" stroke={C.pulp} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        </>
      ),
    },
    {
      caption: "Infection cleaned out",
      art: (
        <>
          <Gum />
          <Tooth>
            <path d={PULP} fill="#fff" stroke={C.toothLine} strokeWidth={1.2} strokeDasharray="3 2.5" />
          </Tooth>
          <path d="M60 2V48" stroke={C.metalLine} strokeWidth={2.2} strokeLinecap="round" />
          <path d="M60 2V14" stroke={C.ink} strokeWidth={5} strokeLinecap="round" />
          <circle cx={44} cy={20} r={2.5} fill="#bfe3ff" />
          <circle cx={78} cy={24} r={3} fill="#bfe3ff" />
          <circle cx={70} cy={14} r={2} fill="#bfe3ff" />
        </>
      ),
    },
    {
      caption: "Sealed — your tooth is saved",
      art: (
        <>
          <Gum />
          <Tooth>
            <path d={PULP} fill={C.fill} fillOpacity={0.85} />
            <path d="M52 12Q60 9 68 12L67 30Q60 33 53 30Z" fill="#e8eef7" stroke={C.toothLine} strokeWidth={1} />
          </Tooth>
          <Badge />
        </>
      ),
    },
  ],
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
 * One large picture that plays the story for a concern: the problem, what we do, the result.
 * It plays on its own (progress bars like a story), pauses while hovered, and can be tapped,
 * swiped or arrowed through; once the visitor takes over, it stays where they put it.
 */
export function CareStory({ id, labels }: { id: StoryId; labels: readonly string[] }) {
  const frames = STORIES[id];
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState(false);
  const x0 = useRef<number | null>(null);
  const last = frames.length - 1;

  const go = (i: number) => {
    setHeld(true);
    setStep(Math.max(0, Math.min(last, i)));
  };

  return (
    <figure
      className="group relative flex h-full touch-pan-y select-none flex-col overflow-hidden rounded-[1.75rem] bg-[radial-gradient(70%_60%_at_50%_55%,#ffffff,transparent_70%),linear-gradient(160deg,#eef1f7,#e4e8f1)] p-5 sm:p-7"
      onPointerDown={(e) => {
        x0.current = e.clientX;
      }}
      onPointerUp={(e) => {
        if (x0.current === null) return;
        const dx = e.clientX - x0.current;
        x0.current = null;
        if (Math.abs(dx) > 40) go(step + (dx < 0 ? 1 : -1));
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(step + 1);
        if (e.key === "ArrowLeft") go(step - 1);
      }}
    >
      {/* Story bars */}
      <div className="flex gap-2" role="group" aria-label="Steps">
        {labels.map((label, i) => {
          const done = i < step || (held && i === step);
          const playing = !held && i === step;
          const result = i === last;
          return (
            <button
              key={label}
              type="button"
              onClick={() => go(i)}
              aria-current={i === step ? "step" : undefined}
              className="min-w-0 flex-1 rounded-lg pb-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock"
            >
              <span className="relative block h-1 overflow-hidden rounded-full bg-ink/10">
                <span
                  key={`${id}-${step}-${held}`}
                  onAnimationEnd={() => setStep((s) => (s === last ? 0 : s + 1))}
                  className={cn(
                    "absolute inset-0 origin-left rounded-full",
                    result ? "bg-success" : "bg-marigold",
                    done ? "scale-x-100" : playing ? "scale-x-0 motion-safe:animate-[storyFill_3.4s_linear_forwards] motion-reduce:scale-x-100 group-hover:[animation-play-state:paused]" : "scale-x-0",
                  )}
                />
              </span>
              <span className={cn("mt-2.5 block truncate text-[0.7rem] font-semibold uppercase tracking-[0.12em] transition-colors sm:text-xs", i === step ? "text-ink" : "text-muted")}>
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {/* The picture: all frames stacked, crossfading */}
      <div className="relative mx-auto my-4 aspect-[120/140] w-full max-w-[13rem] flex-1 sm:my-6 sm:max-w-[16rem]">
        <div aria-hidden className="absolute inset-x-[4%] bottom-[2%] h-[10%] rounded-[50%] bg-ink/10 blur-md" />
        {frames.map((f, i) => (
          <svg
            key={f.caption}
            viewBox="0 0 120 140"
            aria-hidden
            className={cn(
              "absolute inset-0 size-full transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.2,0.8,0.2,1)] [filter:drop-shadow(0_14px_18px_rgb(28_39_64/0.18))]",
              i === step ? "scale-100 opacity-100" : i < step ? "-translate-x-6 scale-95 opacity-0" : "translate-x-6 scale-95 opacity-0",
            )}
          >
            <defs>
              <clipPath id={`care-${id}-${i}`}>
                <rect width={120} height={140} rx={18} />
              </clipPath>
            </defs>
            <g clipPath={`url(#care-${id}-${i})`}>{f.art}</g>
          </svg>
        ))}
      </div>

      <figcaption aria-live="polite" className="flex items-center justify-center gap-2 text-center font-display text-lg font-semibold tracking-[-0.01em] text-ink sm:text-xl">
        {step === last && (
          <span className="grid size-6 place-items-center rounded-full bg-success text-white">
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
          </span>
        )}
        {frames[step].caption}
      </figcaption>
    </figure>
  );
}
