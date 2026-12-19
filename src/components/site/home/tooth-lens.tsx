"use client";

import { useEffect, useRef, type RefObject } from "react";
import { ScanLine } from "lucide-react";

type Part = string;
type Pt = [x: number, y: number];
/** Several points per part, as % of the picture. The lens selects the part with the nearest point. */
export type LensZones = [Part, Pt[]][];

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
 * A round X-ray lens over the tooth picture. Drag it (or tap the picture) and the part under it is selected;
 * when the selection changes elsewhere the lens glides to that part. The picture leans towards the drag.
 * Everything moves by direct style writes, so dragging never re-renders React.
 */
export function ToothLens({
  boxRef,
  src,
  selected,
  label,
  anchors,
  zones,
  onSelect,
}: {
  boxRef: RefObject<HTMLDivElement | null>;
  src: string;
  selected: Part;
  label: string;
  anchors: Record<Part, Pt>;
  zones: LensZones;
  onSelect: (id: Part) => void;
}) {
  const lensRef = useRef<HTMLDivElement>(null);
  const xrayRef = useRef<HTMLDivElement>(null);
  const live = useRef({ onSelect, selected, anchors, zones });
  const st = useRef({ x: anchors[selected][0], y: anchors[selected][1], picked: selected as Part, dragging: false, raf: 0, still: false });

  useEffect(() => {
    live.current = { onSelect, selected, anchors, zones };
  });

  // Pointer handling and layout, attached once to the picture box.
  useEffect(() => {
    const box = boxRef.current;
    const lens = lensRef.current;
    const xray = xrayRef.current;
    if (!box || !lens || !xray) return;
    const s = st.current;
    s.still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const place = (x: number, y: number) => {
      s.x = clamp(x, 6, 94);
      s.y = clamp(y, 6, 92);
      const W = box.offsetWidth;
      const H = box.offsetHeight;
      const L = lens.offsetWidth;
      lens.style.left = `${s.x}%`;
      lens.style.top = `${s.y}%`;
      xray.style.backgroundSize = `${W}px ${H}px`;
      xray.style.backgroundPosition = `${L / 2 - (s.x / 100) * W}px ${L / 2 - (s.y / 100) * H}px`;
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

    place(s.x, s.y);
    const ro = new ResizeObserver(() => place(s.x, s.y));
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

  return (
    <div
      ref={lensRef}
      className="absolute z-[1] aspect-square w-[25cqw] min-w-24 -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none [[data-dragging]_&]:cursor-grabbing"
      style={{ left: `${anchors[selected][0]}%`, top: `${anchors[selected][1]}%` }}
    >
      <div className="absolute inset-0 overflow-hidden rounded-full bg-[#07111f] shadow-[0_18px_40px_-12px_rgb(0_0_0/0.65)] ring-2 ring-white/90">
        <div ref={xrayRef} aria-hidden className="absolute inset-0 bg-no-repeat [filter:grayscale(1)_contrast(1.7)_brightness(1.05)]" style={{ backgroundImage: `url(${src})` }} />
        <div aria-hidden className="absolute inset-0 bg-[#5fb7ff] mix-blend-color opacity-60" />
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(circle,transparent_55%,rgb(0_20_40/0.55))]" />
        <div aria-hidden className="absolute inset-x-0 h-px bg-[#9fd6ff]/80 shadow-[0_0_10px_2px_rgb(120_200_255/0.7)] motion-safe:animate-[lensScan_2.4s_ease-in-out_infinite]" />
      </div>
      <span aria-hidden className="pointer-events-none absolute left-1/2 top-full mt-2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink/90 px-2.5 py-1 text-[0.7rem] font-semibold text-white ring-1 ring-white/20">
        <ScanLine className="size-3 text-[#9fd6ff]" />
        {label}
      </span>
    </div>
  );
}
