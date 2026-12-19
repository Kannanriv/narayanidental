"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import implantPhoto from "@/assets/home/implant-anatomy.webp";
import toothPhoto from "@/assets/home/tooth-anatomy.webp";
import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { AccentText } from "./accent";
import { ToothLens, type LensZones } from "./tooth-lens";
import { GUIDE_COPY, IMPLANT_PARTS, TOOTH_LAYERS, type ImplantPart, type ToothLayer } from "./guide-content";

type Mode = "natural" | "implant";
type PartId = ToothLayer["id"] | ImplantPart["id"];
type Pt = [x: number, y: number];

const T = GUIDE_COPY.tooth;
const DEFAULT: Record<Mode, PartId> = { natural: "pulp", implant: "post" };

/**
 * One cut-out picture per view. `pins` are the centres of the numbers printed on each picture (as % of it):
 * our pins sit exactly on top, so the highlight follows the selection. `zones` are several points per part
 * that the X-ray lens uses to work out what it is over. `pin` is the pin width as % of the picture.
 */
const PHOTOS: Record<Mode, { img: StaticImageData; alt: string; pin: number; pins: Record<string, Pt>; zones: LensZones }> = {
  natural: {
    img: toothPhoto,
    alt: T.photoAlt,
    pin: 4.7,
    pins: { enamel: [23.77, 15.56], dentine: [29.31, 26.88], pulp: [39.3, 28.51], canals: [46.37, 56.51], gum: [66.3, 40.48], bone: [62.02, 66.67] },
    zones: [
      ["enamel", [[24, 15], [32, 8], [45, 9], [56, 6], [61, 17], [27, 24]]],
      ["dentine", [[29, 27], [36, 20], [50, 21], [31, 40], [51, 40], [36, 62], [50, 62]]],
      ["pulp", [[39, 28], [45, 29], [42, 34]]],
      ["canals", [[46, 56], [33, 55], [34, 68], [46, 70], [40, 48]]],
      ["gum", [[66, 40], [77, 35], [16, 37], [21, 33], [56, 36]]],
      ["bone", [[62, 67], [75, 58], [80, 80], [62, 86], [20, 60], [17, 80], [38, 82]]],
    ],
  },
  implant: {
    img: implantPhoto,
    alt: T.photoAltImplant,
    pin: 9.2,
    pins: { crown: [24.0, 19.97], abutment: [34.43, 35.43], post: [33.29, 64.57] },
    zones: [
      ["crown", [[24, 20], [36, 9], [52, 9], [64, 18], [60, 32], [28, 30], [50, 25]]],
      ["abutment", [[40, 28], [34, 35], [42, 38], [44, 33]]],
      ["post", [[33, 64], [40, 50], [40, 70], [41, 82], [36, 45], [45, 60]]],
    ],
  },
};

/** Tap-to-explore cut-away of a tooth, with an implant view and a draggable X-ray lens. */
export function ToothExplorer({ layerLinks }: { layerLinks: Partial<Record<ToothLayer["id"], string>> }) {
  const [mode, setMode] = useState<Mode>("natural");
  const [selected, setSelected] = useState<PartId>(DEFAULT.natural);

  const parts: { id: PartId; name: string; text: string }[] = mode === "natural" ? TOOTH_LAYERS : IMPLANT_PARTS;
  const current = parts.find((p) => p.id === selected) ?? parts[0];
  const href = mode === "natural" ? layerLinks[current.id as ToothLayer["id"]] : undefined;
  const linkLabel = mode === "natural" ? TOOTH_LAYERS.find((l) => l.id === current.id)?.link?.label : undefined;

  const switchMode = (m: Mode) => {
    setMode(m);
    setSelected(DEFAULT[m]);
  };
  const photoBox = useRef<HTMLDivElement>(null);
  const P = PHOTOS[mode];
  const ratio = P.img.width / P.img.height;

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
          <div className="relative h-[24rem] [container-type:size] [perspective:1100px] sm:h-[30rem] lg:h-full">
            <div
              key={mode}
              ref={photoBox}
              style={{ aspectRatio: `${P.img.width} / ${P.img.height}`, width: `min(100cqw, calc(92cqh * ${ratio}))` }}
              className="absolute inset-0 m-auto select-none [container-type:inline-size] [transform-style:preserve-3d] [will-change:transform] motion-safe:animate-fade"
            >
              <Image
                src={P.img}
                alt={P.alt}
                fill
                sizes="(min-width: 1024px) 680px, 100vw"
                className="pointer-events-none select-none object-contain [filter:drop-shadow(0_28px_32px_rgb(0_0_0/0.45))]"
                draggable={false}
              />
              <ToothLens boxRef={photoBox} src={P.img.src} selected={current.id} label={current.name} anchors={P.pins} zones={P.zones} onSelect={(id) => setSelected(id as PartId)} />
              {parts.map((l) => {
                const on = selected === l.id;
                const [x, y] = P.pins[l.id];
                return (
                  <button
                    key={l.id}
                    type="button"
                    aria-label={l.name}
                    aria-pressed={on}
                    onClick={() => setSelected(l.id)}
                    style={{ left: `${x}%`, top: `${y}%`, width: `${P.pin}cqw`, fontSize: `max(0.62rem, ${P.pin * 0.33}cqw)` }}
                    className={cn(
                      "absolute z-[2] grid aspect-square min-w-[1.75rem] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full font-display font-bold tabular-nums shadow-[0_4px_14px_rgb(0_0_0/0.35)] transition-[background-color,transform] duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold",
                      on ? "scale-110 bg-marigold text-ink" : "bg-white text-ink hover:scale-110",
                    )}
                  >
                    {on && <span aria-hidden className="absolute inset-0 rounded-full bg-marigold/60 motion-safe:animate-ping" />}
                    <span className="relative">{numbers[l.id]}</span>
                  </button>
                );
              })}
            </div>
            <span className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/70 ring-1 ring-white/15">
              {T.hintPhoto}
            </span>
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
