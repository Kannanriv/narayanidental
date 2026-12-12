"use client";

import { useEffect } from "react";

/** Scrolls the element with this id into view once (e.g. the invoice opened from a "Pay now" link). */
export function ScrollIntoView({ id }: { id: string }) {
  useEffect(() => {
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [id]);
  return null;
}
