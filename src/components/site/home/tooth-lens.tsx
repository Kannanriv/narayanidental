"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { ScanLine, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

type Part = string;
type Pt = [x: number, y: number];
/** Several points per part, as % of the picture. The lens selects the part with the nearest point. */
export type LensZones = [Part, Pt[]][];
/** A problem that only shows up on an X-ray: invisible on the photo, visible inside the lens. */
export type LensFinding = { id: string; label: string; at: Pt };

const nearest = (zones: LensZones, x: number, y: number): Part => {
  let best = zones[0]?.[0] ?? "";
  let d = Infinity;
  for (const [id, pts] of zones)
    for (const [px, py] of pts) {
      const dd = (px - x) ** 2 + (py - y) ** 2;
      if (dd < d) {
        d = dd;
        best = id;
      }
    }
  return best;
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const THRESHOLD = 4;

/**
 * An X-ray scanner over the tooth picture. Drag it (or tap the picture) and the part under it is selected;
 * hidden problems that only an X-ray shows appear inside it, and are reported once found. When the selection
 * changes elsewhere the scanner glides to that part. Moving it writes styles directly, so dragging never re-renders.
 */
export function ToothLens({
  boxRef,
  src,
  selected,
  label,
  anchors,
  zones,
  findings = [],
  onSelect,
  onFind,
}: {
  boxRef: RefObject<HTMLDivElement | null>;
  src: string;
  selected: Part;
  label: string;
  anchors: Record<Part, Pt>;
  zones: LensZones;
  findings?: LensFinding[];
  onSelect: (id: Part) => void;
  onFind?: (id: string) => void;
}) {
  const lensRef = useRef<HTMLDivElement>(null);
  const xrayRef = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState<string | null>(null);
  const live = useRef({ onSelect, onFind, selected, anchors, zones, findings });
  const st = useRef({ x: anchors[selected][0], y: anchors[selected][1], picked: selected as Part, over: null as string | null, dragging: false, raf: 0, still: false });

  useEffect(() => {
    live.current = { onSelect, onFind, selected, anchors, zones, findings };
  });

  // Pointer handling and layout, attached once to the picture box.
  useEffect(() => {
    const box = boxRef.current;
    const lens = lensRef.current;
    const xray = xrayRef.current;
    if (!box || !lens || !xray) return;
    const s = st.current;
    s.still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const place = (x: number, y: number, moved = true) => {
      s.x = clamp(x, 6, 94);
      s.y = clamp(y, 6, 92);
      const W = box.offsetWidth;
      const H = box.offsetHeight;
      const L = lens.offsetWidth;
      if (!W || !H || !L) return;
      lens.style.left = `${s.x}%`;
      lens.style.top = `${s.y}%`;
      // Low on the picture, the label goes above the lens so the hint bar never covers it.
      lens.toggleAttribute("data-low", s.y > 62);
      // The X-ray copy of the whole picture slides under the lens window.
      xray.style.width = `${W}px`;
      xray.style.height = `${H}px`;
      xray.style.transform = `translate(${L / 2 - (s.x / 100) * W}px, ${L / 2 - (s.y / 100) * H}px)`;
      // Is a hidden problem near the centre of the lens? Only asked when the lens moved, not on a resize.
      if (!moved) return;
      let hit: string | null = null;
      for (const f of live.current.findings) {
        if (Math.hypot(((f.at[0] - s.x) / 100) * W, ((f.at[1] - s.y) / 100) * H) < L * 0.3) hit = f.id;
      }
      if (hit !== s.over) {
        s.over = hit;
        setOver(hit);
        if (hit) live.current.onFind?.(hit);
      }
    };
    const pick = () => {
      const id = nearest(live.current.zones, s.x, s.y);
      if (id !== s.picked) {
        s.picked = id;
        live.current.onSelect(id);
      }
    };
    const lean = (on: boolean) => {
      if (s.still) return;
      box.style.transition = on ? "transform 0.3s cubic-bezier(0.2,0.8,0.2,1)" : "transform 0.9s cubic-bezier(0.2,1.45,0.35,1)";
      box.style.transform = on ? `rotateX(${-(s.y - 50) * 0.12}deg) rotateY(${(s.x - 50) * 0.16}deg)` : "rotateX(0deg) rotateY(0deg)";
    };
    const glide = (x: number, y: number, then?: () => void) => {
      cancelAnimationFrame(s.raf);
      if (s.still) {
        place(x, y);
        then?.();
        return;
      }
      const fx = s.x, fy = s.y, t0 = performance.now(), dur = 520;
      const tick = (t: number) => {
        const k = Math.min(1, (t - t0) / dur);
        const e = 1 - (1 - k) ** 3;
        place(fx + (x - fx) * e, fy + (y - fy) * e);
        if (k < 1) s.raf = requestAnimationFrame(tick);
        else then?.();
      };
      s.raf = requestAnimationFrame(tick);
    };
    const toLocal = (e: PointerEvent) => {
      // offsetWidth ignores the tilt, so map through the untransformed size around the box centre.
      const r = box.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      return { x: 50 + ((e.clientX - cx) / box.offsetWidth) * 100, y: 50 + ((e.clientY - cy) / box.offsetHeight) * 100 };
    };

    let down: { id: number; x0: number; y0: number; dx: number; dy: number; onLens: boolean; onPin: boolean; mouse: boolean } | null = null;
    let swallow = false;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const t = e.target as HTMLElement;
      const onLens = lens.contains(t);
      const p = toLocal(e);
      down = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: onLens ? s.x - p.x : 0, dy: onLens ? s.y - p.y : 0, onLens, onPin: !!t.closest("button"), mouse: e.pointerType === "mouse" };
      if (onLens) e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      // Touch drags only start on the lens, so swiping the picture still scrolls the page.
      if (!s.dragging) {
        if (!(down.onLens || down.mouse)) return;
        if (Math.hypot(e.clientX - down.x0, e.clientY - down.y0) < THRESHOLD) return;
        s.dragging = true;
        cancelAnimationFrame(s.raf);
        box.setAttribute("data-dragging", "");
        try {
          box.setPointerCapture(down.id);
        } catch {
          /* gone */
        }
      }
      const p = toLocal(e);
      place(p.x + down.dx, p.y + down.dy);
      pick();
      lean(true);
    };
    const onUp = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const d = down;
      down = null;
      if (s.dragging) {
        s.dragging = false;
        swallow = true;
        box.removeAttribute("data-dragging");
        lean(false);
        return;
      }
      if (!d.onPin && !d.onLens) {
        const p = toLocal(e);
        glide(p.x, p.y, pick);
      }
    };
    const onCancel = () => {
      down = null;
      if (s.dragging) {
        s.dragging = false;
        box.removeAttribute("data-dragging");
        lean(false);
      }
    };
    const onClick = (e: MouseEvent) => {
      if (swallow) {
        e.preventDefault();
        e.stopPropagation();
        swallow = false;
      }
    };

    place(s.x, s.y, false);
    const ro = new ResizeObserver(() => place(s.x, s.y, false));
    ro.observe(box);
    box.addEventListener("pointerdown", onDown);
    box.addEventListener("pointermove", onMove);
    box.addEventListener("pointerup", onUp);
    box.addEventListener("pointercancel", onCancel);
    box.addEventListener("click", onClick, true);
    // Selection changed from outside (list, pins, arrows): glide the lens there.
    (s as typeof s & { glideTo?: (p: Part) => void }).glideTo = (p: Part) => {
      const [x, y] = live.current.anchors[p];
      s.picked = p;
      glide(x, y);
    };
    return () => {
      cancelAnimationFrame(s.raf);
      ro.disconnect();
      box.removeEventListener("pointerdown", onDown);
      box.removeEventListener("pointermove", onMove);
      box.removeEventListener("pointerup", onUp);
      box.removeEventListener("pointercancel", onCancel);
      box.removeEventListener("click", onClick, true);
    };
  }, [boxRef]);

  useEffect(() => {
    const s = st.current as typeof st.current & { glideTo?: (p: Part) => void };
    if (s.dragging || s.picked === selected) return;
    s.glideTo?.(selected);
  }, [selected]);

  const found = findings.find((f) => f.id === over);

  return (
    // Position is written by `place()` only (no style prop), so a re-render never snaps the lens back.
    <div
      ref={lensRef}
      className="absolute z-[1] aspect-square w-[27cqw] min-w-24 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none [[data-dragging]_&]:cursor-grabbing"
    >
      <div
        className={cn(
          "absolute inset-0 overflow-hidden rounded-full bg-[#07111f] shadow-[0_18px_40px_-12px_rgb(0_0_0/0.65)] ring-2 transition-[box-shadow] duration-300",
          found ? "ring-marigold shadow-[0_0_0_6px_rgb(224_136_74/0.3),0_18px_40px_-12px_rgb(0_0_0/0.65)]" : "ring-white/90",
        )}
      >
        <div ref={xrayRef} aria-hidden className="absolute left-0 top-0">
          <div className="absolute inset-0 bg-[length:100%_100%] bg-no-repeat [filter:grayscale(1)_contrast(1.7)_brightness(1.05)]" style={{ backgroundImage: `url(${src})` }} />
          {/* On an X-ray, decay and infection show as dark shadows: only visible through the lens. */}
          {findings.map((f) => (
            <span
              key={f.id}
              className="absolute aspect-square w-[9%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgb(0_0_0/0.95)_0%,rgb(0_0_0/0.75)_40%,transparent_72%)]"
              style={{ left: `${f.at[0]}%`, top: `${f.at[1]}%` }}
            >
              <span
                className={cn(
                  "absolute -inset-[30%] rounded-full border-2 border-dashed border-marigold transition-opacity duration-300",
                  over === f.id ? "opacity-100 motion-safe:animate-[spin_6s_linear_infinite]" : "opacity-0",
                )}
              />
            </span>
          ))}
        </div>
        <div aria-hidden className="absolute inset-0 bg-[#5fb7ff] mix-blend-color opacity-60" />
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle,transparent_55%,rgb(0_20_40/0.55))]" />
        <div aria-hidden className="absolute inset-x-0 h-px bg-[#9fd6ff]/80 shadow-[0_0_10px_2px_rgb(120_200_255/0.7)] motion-safe:animate-[lensScan_2.4s_ease-in-out_infinite]" />
        <span aria-hidden className="absolute left-1/2 top-2.5 -translate-x-1/2 text-[0.55rem] font-bold uppercase tracking-[0.2em] text-[#9fd6ff]/90">
          X-ray
        </span>
      </div>
      <span
        aria-live="polite"
        className={cn(
          "pointer-events-none absolute left-1/2 top-full mt-2 inline-flex -translate-x-1/2 [[data-low]_&]:bottom-full [[data-low]_&]:top-auto [[data-low]_&]:mb-2 [[data-low]_&]:mt-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[0.7rem] font-semibold ring-1 transition-colors",
          found ? "bg-marigold text-ink ring-marigold" : "bg-ink/90 text-white ring-white/20",
        )}
      >
        {found ? <TriangleAlert className="size-3" aria-hidden /> : <ScanLine className="size-3 text-[#9fd6ff]" aria-hidden />}
        {found ? `Found: ${found.label}` : label}
      </span>
    </div>
  );
}
