"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import toothPhoto from "@/assets/home/tooth-anatomy.jpg";
import { Component, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight, Rotate3d } from "lucide-react";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
import { useDragTilt } from "./drag-tilt";
import { GUIDE_COPY, IMPLANT_PARTS, TOOTH_LAYERS, type ImplantPart, type ToothLayer } from "./guide-content";

type Mode = "natural" | "implant";

/** The realistic 3D model: its own chunk, fetched only when the section comes near the screen. */
const ToothScene = dynamic(() => import("./tooth3d/tooth-scene"), { ssr: false });

/** If WebGL or the 3D code fails, keep the drawing. */
class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
type PartId = ToothLayer["id"] | ImplantPart["id"];

const T = GUIDE_COPY.tooth;
const DEFAULT: Record<Mode, PartId> = { natural: "pulp", implant: "post" };

/**
 * Centres of the numbers printed on tooth-anatomy.jpg (1285 × 1224), as % of the picture.
 * Our pins sit exactly on top of them, so the highlight follows the selected part.
 */
const PHOTO_PINS: Record<ToothLayer["id"], [x: number, y: number]> = {
  enamel: [23.77, 15.56],
  dentine: [29.31, 26.88],
  pulp: [39.3, 28.51],
  canals: [46.37, 56.51],
  gum: [66.3, 40.48],
  bone: [62.02, 66.67],
};

// Shared outlines (viewBox 0 0 320 420).
const CROWN_OUTER = "M88 70 C88 40 120 30 140 42 C152 50 168 50 180 42 C200 30 232 40 232 70 C232 120 228 165 224 205 L96 205 C92 165 88 120 88 70Z";
const BONE = "M0 252 Q160 228 320 252 V420 H0Z";
const GUM = "M0 214 Q60 198 96 220 Q160 248 224 220 Q260 198 320 214 V262 Q160 240 0 262Z";

/** A selectable region of the implant drawing. */
function Region({ id, label, selected, onSelect, children }: { id: PartId; label: string; selected: PartId; onSelect: (id: PartId) => void; children: ReactNode }) {
  const on = selected === id;
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(id);
    }
  };
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={label}
      aria-pressed={on}
      onClick={() => onSelect(id)}
      onKeyDown={onKey}
      className={cn(
        "cursor-pointer outline-none transition-opacity duration-300 focus-visible:[&>*]:stroke-peacock focus-visible:[&>*]:stroke-[3]",
        on ? "[&>*]:stroke-marigold-600 [&>*]:stroke-[3]" : "opacity-80 hover:opacity-100",
      )}
    >
      {children}
    </g>
  );
}

/** Tap-to-explore cross-section of a tooth, with an implant view. */
export function ToothExplorer({ layerLinks }: { layerLinks: Partial<Record<ToothLayer["id"], string>> }) {
  const [mode, setMode] = useState<Mode>("natural");
  const [selected, setSelected] = useState<PartId>(DEFAULT.natural);

  const parts: { id: PartId; name: string; text: string }[] = mode === "natural" ? TOOTH_LAYERS : IMPLANT_PARTS;
  const current = parts.find((p) => p.id === selected) ?? parts[0];
  const href = mode === "natural" ? layerLinks[current.id as ToothLayer["id"]] : undefined;
  const linkLabel = mode === "natural" ? TOOTH_LAYERS.find((l) => l.id === current.id)?.link?.label : undefined;

  // 3D: load when near the viewport, render only while visible, keep the drawing until the first frame is ready.
  const card = useRef<HTMLDivElement>(null);
  const [want3d, setWant3d] = useState(false);
  const [inView, setInView] = useState(false);
  const [ready, setReady] = useState(false);
  // On phones and low-power devices the drawing stays until the visitor asks for 3D (saves ~440 KB and the GPU).
  const [can3d, setCan3d] = useState<"no" | "ask" | "auto">("no");
  useEffect(() => {
    const el = card.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
    if (!webglAvailable()) return;
    const lite = nav.connection?.saveData || window.matchMedia("(max-width: 767px)").matches || (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4;
    const auto = !lite;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- device capability is only known on the client
    setCan3d(auto ? "auto" : "ask");
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && auto) setWant3d(true);
        setInView(e.isIntersecting);
      },
      { rootMargin: "300px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const show3d = want3d && ready;
  const onScenePick = (id: string) => {
    if (parts.some((p) => p.id === id)) setSelected(id as PartId);
  };

  const switchMode = (m: Mode) => {
    setMode(m);
    setSelected(DEFAULT[m]);
    setReady(false);
  };
  const photo = mode === "natural";
  const { ref: tiltRef, handlers: tiltHandlers } = useDragTilt<HTMLDivElement>();

  const numbers: Record<string, string> = Object.fromEntries(parts.map((p, i) => [p.id, String(i + 1).padStart(2, "0")]));
  const index = parts.findIndex((p) => p.id === current.id);

  const partButton = (p: { id: PartId; name: string }, i: number, compact = false) => {
    const on = selected === p.id;
    return (
      <button
        type="button"
        aria-pressed={on}
        onClick={() => setSelected(p.id)}
        className={cn(
          "group flex items-center gap-3 rounded-full text-left font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold",
          compact ? "shrink-0 px-4 py-2 text-sm ring-1" : "w-full py-2.5 text-[1.05rem]",
          compact && (on ? "bg-marigold text-ink ring-marigold" : "text-white/75 ring-white/20"),
          !compact && (on ? "text-white" : "text-white/50 hover:text-white/85"),
        )}
      >
        <span className={cn("tabular text-xs", compact ? (on ? "text-ink/60" : "text-white/40") : on ? "text-marigold" : "text-white/35")}>{numbers[p.id]}</span>
        {p.name}
        {!compact && <span aria-hidden className={cn("ml-auto h-px bg-marigold transition-all duration-500", on ? "w-8" : "w-0")} />}
      </button>
    );
  };

  return (
    <section aria-labelledby="tooth-heading" className="py-20 sm:py-28">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-xl">
            <h2 id="tooth-heading" className="text-balance font-display text-5xl font-semibold leading-[1] tracking-[-0.045em] sm:text-7xl">
              <AccentText text={T.heading} />
            </h2>
            <p className="mt-5 max-w-md leading-relaxed text-ink-soft">{T.intro}</p>
          </div>
          <div role="radiogroup" aria-label={T.heading.replace(/\*/g, "")} className="inline-flex rounded-full bg-white p-1 ring-1 ring-line">
            {(["natural", "implant"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => switchMode(m)}
                className={cn(
                  "rounded-full px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock",
                  mode === m ? "bg-ink text-white" : "text-ink-soft hover:text-ink",
                )}
              >
                {m === "natural" ? T.naturalLabel : T.implantLabel}
              </button>
            ))}
          </div>
        </div>

        {/* The studio: index · model · what it does */}
        <div className="relative mt-10 overflow-hidden rounded-[1.75rem] bg-ink text-white sm:rounded-[2.25rem] lg:grid lg:h-[40rem] lg:grid-cols-[13rem_minmax(0,1fr)_20rem]">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_60%_at_50%_42%,rgb(94_107_140/0.55),transparent_72%)]" />
          <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/25 to-transparent" />

          {/* Index (desktop) */}
          <ul aria-label={T.partsLabel} className="relative hidden flex-col justify-center gap-0.5 pl-8 lg:flex">
            {parts.map((p, i) => (
              <li key={p.id}>{partButton(p, i)}</li>
            ))}
          </ul>

          {/* Model */}
          <div ref={card} className="relative h-[24rem] [container-type:size] [perspective:1100px] sm:h-[30rem] lg:h-full">
            {photo && (
              <div
                ref={tiltRef}
                {...tiltHandlers}
                className="absolute inset-0 m-auto aspect-[1285/1224] w-[min(100cqw,calc(96cqh*1285/1224))] cursor-grab touch-pan-y select-none [container-type:inline-size] [transform-style:preserve-3d] [will-change:transform] data-[dragging]:cursor-grabbing"
              >
                <Image
                  src={toothPhoto}
                  alt={T.photoAlt}
                  fill
                  sizes="(min-width: 1024px) 680px, 100vw"
                  placeholder="blur"
                  className="select-none object-contain [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,#000_9%,#000_91%,transparent),linear-gradient(to_bottom,transparent,#000_5%,#000_93%,transparent)]"
                  draggable={false}
                />
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-0 opacity-[var(--glare,0)] mix-blend-soft-light transition-opacity duration-500 [mask-composite:intersect] [mask-image:linear-gradient(to_right,transparent,#000_9%,#000_91%,transparent),linear-gradient(to_bottom,transparent,#000_5%,#000_93%,transparent)] [background:radial-gradient(circle_at_var(--gx,50%)_var(--gy,50%),rgb(255_255_255/0.55),transparent_45%)]"
                />
                {TOOTH_LAYERS.map((l) => {
                  const on = selected === l.id;
                  const [x, y] = PHOTO_PINS[l.id];
                  return (
                    <button
                      key={l.id}
                      type="button"
                      aria-label={l.name}
                      aria-pressed={on}
                      onClick={() => setSelected(l.id)}
                      style={{ left: `${x}%`, top: `${y}%` }}
                      className={cn(
                        "absolute grid aspect-square w-[4.7cqw] min-w-[1.75rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-display text-[max(0.62rem,1.55cqw)] font-bold tabular-nums shadow-[0_4px_14px_rgb(0_0_0/0.35)] transition-[background-color,transform] duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold",
                        on ? "scale-110 bg-marigold text-ink" : "bg-white text-ink hover:scale-110",
                      )}
                    >
                      {on && <span aria-hidden className="absolute inset-0 rounded-full bg-marigold/60 motion-safe:animate-ping" />}
                      <span className="relative">{numbers[l.id]}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {!photo && (
              <svg
                viewBox="0 0 320 420"
                className={cn("absolute inset-0 m-auto h-[82%] w-auto transition-opacity duration-700", show3d && "invisible opacity-0")}
                role="group"
                aria-label={T.implantLabel}
              >
                <g aria-hidden className="opacity-60">
                  <path d={BONE} className="fill-[#efe3cb] stroke-white/20" strokeWidth={1.5} />
                </g>
                <Region id="post" label={IMPLANT_PARTS[2].name} selected={selected} onSelect={setSelected}>
                  <path d="M140 238 H180 L176 360 Q160 392 144 360 Z" className="fill-[#a2a7af] stroke-[#80858d]" strokeWidth={1.5} />
                  <path d="M141 256 H179 M141 272 H179 M142 288 H178 M142 304 H178 M143 320 H177 M144 336 H176 M146 352 H174" className="stroke-white/45" strokeWidth={2} fill="none" />
                </Region>
                <Region id="abutment" label={IMPLANT_PARTS[1].name} selected={selected} onSelect={setSelected}>
                  <path d="M146 200 H174 L178 240 H142 Z" className="fill-[#c6cad1] stroke-[#9a9fa7]" strokeWidth={1.5} />
                </Region>
                <Region id="crown" label={IMPLANT_PARTS[0].name} selected={selected} onSelect={setSelected}>
                  <path d={CROWN_OUTER} className="fill-white stroke-ink/25" strokeWidth={1.5} />
                </Region>
                <g aria-hidden className="opacity-60">
                  <path d={GUM} className="fill-[#d98389] stroke-[#c86d74]" strokeWidth={1.5} />
                </g>
              </svg>
            )}
            {want3d && !photo && (
              <SceneBoundary onError={() => setWant3d(false)}>
                <div
                  role="img"
                  aria-label={T.scene3dImplant}
                  className={cn("absolute inset-0 transition-opacity duration-700", show3d ? "opacity-100" : "opacity-0")}
                >
                  <ToothScene mode={mode} selected={selected} onSelect={onScenePick} active={inView} onReady={() => setReady(true)} numbers={numbers} />
                </div>
              </SceneBoundary>
            )}
            {photo ? (
              <span className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/70 ring-1 ring-white/15">
                {T.hintPhoto}
              </span>
            ) : can3d === "ask" && !want3d ? (
              <button
                type="button"
                onClick={() => setWant3d(true)}
                className="absolute bottom-4 left-1/2 inline-flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-[0_8px_24px_rgb(0_0_0/0.3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
              >
                <Rotate3d className="size-4 text-marigold" aria-hidden />
                View in 3D
              </button>
            ) : (
              <span className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/70 ring-1 ring-white/15">
                <span className="pointer-coarse:hidden">{T.hint3d}</span>
                <span className="hidden pointer-coarse:inline">{T.hint3dTouch}</span>
              </span>
            )}
          </div>

          {/* Index (phones and tablets) */}
          <ul aria-label={T.partsLabel} className="relative flex gap-2 overflow-x-auto px-5 pb-1 pt-2 [scrollbar-width:none] lg:hidden">
            {parts.map((p, i) => (
              <li key={p.id}>{partButton(p, i, true)}</li>
            ))}
          </ul>

          {/* What it does */}
          <div aria-live="polite" className="relative flex flex-col justify-center px-5 pb-8 pt-6 sm:px-8 lg:border-l lg:border-white/10 lg:py-10 lg:pl-8 lg:pr-10">
            <div key={`${mode}-${current.id}`} className="motion-safe:animate-fade">
              <p className="text-sm tabular text-white/45">
                <span className="text-marigold">{numbers[current.id]}</span> / {String(parts.length).padStart(2, "0")}
              </p>
              <p className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{current.name}</p>
              <p className="mt-4 leading-relaxed text-white/70">{current.text}</p>
              {href && linkLabel && (
                <Link href={href} className="group mt-6 inline-flex items-center gap-2 font-semibold text-marigold underline-offset-4 hover:underline">
                  {linkLabel}
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>
              )}
            </div>
            <div className="mt-8 hidden gap-2 lg:flex">
              {[-1, 1].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setSelected(parts[(index + d + parts.length) % parts.length].id)}
                  aria-label={d < 0 ? "Previous part" : "Next part"}
                  className="grid size-10 place-items-center rounded-full ring-1 ring-white/20 transition-colors hover:bg-white hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold"
                >
                  <ArrowRight className={cn("size-4", d < 0 && "rotate-180")} aria-hidden />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
