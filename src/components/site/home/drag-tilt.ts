"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";

const MAX_Y = 22; // degrees left/right while dragging
const MAX_X = 12; // degrees up/down while dragging
const HOVER = 5; // gentle lean that follows a mouse
const THRESHOLD = 5; // px of movement before a press becomes a drag (so taps still work)
const SPRING = "transform 0.9s cubic-bezier(0.2, 1.45, 0.35, 1)"; // slight overshoot on release
const FOLLOW = "transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1)";

const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));

/**
 * Drag-to-tilt for a flat picture: it turns in 3D under the pointer, a sheen follows, and it springs back
 * when released. Writes styles directly (no re-renders). Taps still reach child buttons; a drag never clicks.
 * Put `perspective` on the parent. Does nothing for people who prefer reduced motion.
 */
export function useDragTilt<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const s = useRef({ down: false, dragging: false, moved: false, id: -1, x: 0, y: 0, rx: 0, ry: 0, raf: 0, still: false });

  useEffect(() => {
    s.current.still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const st = s.current;
    return () => cancelAnimationFrame(st.raf);
  }, []);

  const apply = (rx: number, ry: number, gx: number, gy: number, glare: number, transition: string) => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(s.current.raf);
    s.current.raf = requestAnimationFrame(() => {
      el.style.transition = transition;
      el.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
      el.style.setProperty("--gx", `${gx}%`);
      el.style.setProperty("--gy", `${gy}%`);
      el.style.setProperty("--glare", String(glare));
    });
    s.current.rx = rx;
    s.current.ry = ry;
  };

  const local = (e: ReactPointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { px: ((e.clientX - r.left) / r.width) * 100, py: ((e.clientY - r.top) / r.height) * 100 };
  };

  const release = () => {
    const st = s.current;
    st.down = false;
    st.dragging = false;
    ref.current?.removeAttribute("data-dragging");
    apply(0, 0, 50, 50, 0, SPRING);
  };

  const handlers = {
    onPointerDown(e: ReactPointerEvent) {
      const st = s.current;
      if (st.still || (e.pointerType === "mouse" && e.button !== 0)) return;
      st.down = true;
      st.dragging = false;
      st.moved = false;
      st.id = e.pointerId;
      st.x = e.clientX;
      st.y = e.clientY;
    },
    onPointerMove(e: ReactPointerEvent) {
      const st = s.current;
      if (st.still || !ref.current) return;
      const { px, py } = local(e);
      if (!st.down) {
        // Mouse hover: a gentle lean towards the pointer.
        if (e.pointerType === "mouse") apply(clamp(-(py - 50) / 50, 1) * HOVER, clamp((px - 50) / 50, 1) * HOVER, px, py, 0.35, FOLLOW);
        return;
      }
      const dx = e.clientX - st.x;
      const dy = e.clientY - st.y;
      if (!st.dragging) {
        if (Math.hypot(dx, dy) < THRESHOLD) return;
        st.dragging = true;
        st.moved = true;
        ref.current.setAttribute("data-dragging", "");
        try {
          ref.current.setPointerCapture(st.id);
        } catch {
          /* pointer already gone */
        }
      }
      apply(clamp(-dy * 0.18, MAX_X), clamp(dx * 0.22, MAX_Y), px, py, 1, "none");
    },
    onPointerUp() {
      if (s.current.down) release();
    },
    onPointerCancel() {
      release();
    },
    onPointerLeave() {
      // While dragging the pointer is captured, so this only ends a hover or an unfinished press.
      if (!s.current.dragging) release();
    },
    /** Swallow the click that ends a drag, so a drag over a number doesn't select it. */
    onClickCapture(e: React.MouseEvent) {
      if (s.current.moved) {
        e.preventDefault();
        e.stopPropagation();
        s.current.moved = false;
      }
    },
  };

  return { ref, handlers };
}
