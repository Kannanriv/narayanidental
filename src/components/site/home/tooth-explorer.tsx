"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Component, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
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

// Shared outlines (viewBox 0 0 320 420).
const CROWN_OUTER = "M88 70 C88 40 120 30 140 42 C152 50 168 50 180 42 C200 30 232 40 232 70 C232 120 228 165 224 205 L96 205 C92 165 88 120 88 70Z";
const CROWN_INNER = "M104 78 C104 58 124 52 140 60 C152 66 168 66 180 60 C196 52 216 58 216 78 C216 120 213 160 210 205 L110 205 C107 160 104 120 104 78Z";
const TOOTH =
  "M88 70 C88 40 120 30 140 42 C152 50 168 50 180 42 C200 30 232 40 232 70 C232 120 226 170 222 220 C220 260 214 300 206 340 C202 368 196 388 186 390 C176 392 172 372 168 340 C165 310 163 285 160 270 C157 285 155 310 152 340 C148 372 144 392 134 390 C124 388 118 368 114 340 C106 300 100 260 98 220 C94 170 88 120 88 70Z";
const BONE = "M0 252 Q160 228 320 252 V420 H0Z";
const GUM = "M0 214 Q60 198 96 220 Q160 248 224 220 Q260 198 320 214 V262 Q160 240 0 262Z";

/** A selectable region of the drawing. Non-interactive regions are plain decoration. */
function Region({ id, label, selected, onSelect, interactive = true, children }: { id: PartId; label: string; selected: PartId; onSelect: (id: PartId) => void; interactive?: boolean; children: ReactNode }) {
  if (!interactive) return <g aria-hidden className="opacity-60">{children}</g>;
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
  useEffect(() => {
    const el = card.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saveData || !webglAvailable()) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setWant3d(true);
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
  };

  return (
    <section aria-labelledby="tooth-heading" className="bg-mist-2 py-16 sm:py-24">
      <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div className="order-2 lg:order-1">
          <div ref={card} className="relative mx-auto max-w-[26rem] overflow-hidden rounded-[2rem] border border-line bg-white p-6 shadow-soft sm:p-8">
            <svg viewBox="0 0 320 420" className={cn("h-auto w-full transition-opacity duration-700", show3d && "invisible opacity-0")} role="group" aria-label={mode === "natural" ? T.naturalLabel : T.implantLabel}>
              <Region id="bone" label={TOOTH_LAYERS[5].name} selected={selected} onSelect={setSelected} interactive={mode === "natural"}>
                <path d={BONE} className="fill-mist-2 stroke-line" strokeWidth={1.5} />
              </Region>
              {mode === "natural" ? (
                <>
                  <Region id="dentine" label={TOOTH_LAYERS[1].name} selected={selected} onSelect={setSelected}>
                    <path d={TOOTH} className="fill-mist stroke-ink/35" strokeWidth={1.5} />
                  </Region>
                  <Region id="enamel" label={TOOTH_LAYERS[0].name} selected={selected} onSelect={setSelected}>
                    <path d={`${CROWN_OUTER} ${CROWN_INNER}`} fillRule="evenodd" className="fill-white stroke-ink/30" strokeWidth={1.5} />
                  </Region>
                  <Region id="pulp" label={TOOTH_LAYERS[2].name} selected={selected} onSelect={setSelected}>
                    <path d="M128 110 C128 96 146 96 160 104 C174 96 192 96 192 110 C192 150 186 190 180 232 L140 232 C134 190 128 150 128 110Z" className="fill-marigold/55 stroke-marigold-600/60" strokeWidth={1.5} />
                  </Region>
                  <Region id="canals" label={TOOTH_LAYERS[3].name} selected={selected} onSelect={setSelected}>
                    <path d="M140 230 C136 280 132 330 132 378 L139 378 C141 330 146 280 151 232Z M169 232 C174 280 179 330 181 378 L188 378 C188 330 184 280 180 230Z" className="fill-marigold/85 stroke-marigold-600/70" strokeWidth={1} />
                  </Region>
                </>
              ) : (
                <>
                  <Region id="post" label={IMPLANT_PARTS[2].name} selected={selected} onSelect={setSelected}>
                    <path d="M140 238 H180 L176 360 Q160 392 144 360 Z" className="fill-peacock/80 stroke-peacock" strokeWidth={1.5} />
                    <path d="M141 256 H179 M141 272 H179 M142 288 H178 M142 304 H178 M143 320 H177 M144 336 H176 M146 352 H174" className="stroke-white/45" strokeWidth={2} fill="none" />
                  </Region>
                  <Region id="abutment" label={IMPLANT_PARTS[1].name} selected={selected} onSelect={setSelected}>
                    <path d="M146 200 H174 L178 240 H142 Z" className="fill-lagoon/70 stroke-lagoon" strokeWidth={1.5} />
                  </Region>
                  <Region id="crown" label={IMPLANT_PARTS[0].name} selected={selected} onSelect={setSelected}>
                    <path d={CROWN_OUTER} className="fill-white stroke-ink/30" strokeWidth={1.5} />
                  </Region>
                </>
              )}
              <Region id="gum" label={TOOTH_LAYERS[4].name} selected={selected} onSelect={setSelected} interactive={mode === "natural"}>
                <path d={GUM} className="fill-lagoon/25 stroke-lagoon/40" strokeWidth={1.5} />
              </Region>
            </svg>
            {want3d && (
              <SceneBoundary onError={() => setWant3d(false)}>
                <div
                  role="img"
                  aria-label={mode === "natural" ? T.scene3dNatural : T.scene3dImplant}
                  className={cn("absolute inset-0 bg-gradient-to-b from-white to-mist-2 transition-opacity duration-700", show3d ? "opacity-100" : "opacity-0")}
                >
                  <ToothScene mode={mode} selected={selected} onSelect={onScenePick} active={inView} onReady={() => setReady(true)} />
                  <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-muted shadow-soft">
                    <span className="pointer-coarse:hidden">{T.hint3d}</span>
                    <span className="hidden pointer-coarse:inline">{T.hint3dTouch}</span>
                  </span>
                </div>
              </SceneBoundary>
            )}
          </div>
        </div>

        <div className="order-1 lg:order-2">
          <h2 id="tooth-heading" className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]">
            <AccentText text={T.heading} />
          </h2>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-ink-soft">{T.intro}</p>

          <div role="radiogroup" aria-label={T.heading.replace(/\*/g, "")} className="mt-7 inline-flex rounded-full border border-line bg-white p-1">
            {(["natural", "implant"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => switchMode(m)}
                className={cn(
                  "rounded-full px-5 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock",
                  mode === m ? "bg-peacock text-white" : "text-ink-soft hover:text-ink",
                )}
              >
                {m === "natural" ? T.naturalLabel : T.implantLabel}
              </button>
            ))}
          </div>

          <div aria-live="polite" className="mt-7 min-h-[9.5rem] rounded-2xl border-l-4 border-marigold bg-white p-5 shadow-soft">
            <div key={`${mode}-${current.id}`} className="motion-safe:animate-fade">
              <p className="font-display text-xl font-semibold text-ink">{current.name}</p>
              <p className="mt-1.5 leading-relaxed text-ink-soft">{current.text}</p>
              {href && linkLabel && (
                <Link href={href} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-peacock underline-offset-4 hover:underline">
                  {linkLabel}
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              )}
            </div>
          </div>

          <ul aria-label={T.partsLabel} className="mt-5 flex flex-wrap gap-2">
            {parts.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={selected === p.id}
                  onClick={() => setSelected(p.id)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock",
                    selected === p.id ? "border-marigold-600 bg-marigold/15 text-ink" : "border-line bg-white text-ink-soft hover:border-peacock/40",
                  )}
                >
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
