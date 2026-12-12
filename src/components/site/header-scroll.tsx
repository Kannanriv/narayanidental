"use client";

import { useEffect } from "react";

/** Sets data-scrolled on <html> once the page scrolls, so the sticky site header can gain a soft shadow. */
export function HeaderScroll() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      if (window.scrollY > 8) root.dataset.scrolled = "true";
      else delete root.dataset.scrolled;
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      delete root.dataset.scrolled;
    };
  }, []);
  return null;
}
