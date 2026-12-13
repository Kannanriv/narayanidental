"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, Phone, X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { NAV_LINKS, type MenuGroup } from "./nav-data";

/** Full-screen mobile navigation dialog: focus moves in on open, Tab is trapped, Esc closes and restores focus. */
export function MobileMenu({ groups, tel, phone }: { groups: MenuGroup[]; tel: string; phone: string }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])');
      const visible = [...focusables].filter((el) => el.offsetParent !== null);
      if (!visible.length) return;
      const first = visible[0];
      const last = visible[visible.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-controls="mobile-menu"
        className="hdr-menu inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-mist lg:hidden"
      >
        <Menu className="size-6" aria-hidden />
        <span className="sr-only">Open menu</span>
      </button>

      {open && (
        <div
          id="mobile-menu"
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-enamel animate-fade lg:hidden"
        >
          <div className="container-page flex h-16 shrink-0 items-center justify-between border-b border-line">
            <span className="font-display text-lg font-semibold text-ink">Menu</span>
            <button
              ref={closeRef}
              type="button"
              onClick={close}
              className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-mist"
            >
              <X className="size-6" aria-hidden />
              <span className="sr-only">Close menu</span>
            </button>
          </div>

          <nav aria-label="Mobile" className="container-page flex-1 py-4">
            <details className="group border-b border-line">
              <summary className="flex h-14 cursor-pointer list-none items-center justify-between font-display text-2xl font-semibold text-ink [&::-webkit-details-marker]:hidden">
                Treatments
                <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="space-y-4 pb-5">
                {groups.map((g) => (
                  <div key={g.name}>
                    <p className="mb-1 text-sm font-semibold text-muted">{g.name}</p>
                    <ul>
                      {g.services.map((s) => (
                        <li key={s.slug}>
                          <Link href={`/services/${s.slug}`} onClick={() => setOpen(false)} className="block py-2 text-base font-medium text-ink">
                            {s.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
                <Link href="/services" onClick={() => setOpen(false)} className="inline-block py-1 font-semibold text-peacock underline underline-offset-4">
                  All treatments
                </Link>
              </div>
            </details>
            <ul>
              {[...NAV_LINKS, { href: "/why-narayani", label: "Why Narayani" }, { href: "/gallery", label: "Smile gallery" }, { href: "/blog", label: "Dental guides" }, { href: "/faq", label: "FAQ" }].map((l) => (
                <li key={l.href} className="border-b border-line">
                  <Link href={l.href} onClick={() => setOpen(false)} className="flex h-14 items-center font-display text-2xl font-semibold text-ink">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="container-page grid shrink-0 gap-3 border-t border-line bg-white py-4 sm:grid-cols-3">
            <Link href="/book" onClick={() => setOpen(false)} className={buttonClass("accent", "lg", "w-full")}>
              Book a visit
            </Link>
            <a href={tel} className={buttonClass("secondary", "lg", "w-full")}>
              <Phone className="size-4" aria-hidden />
              Call {phone}
            </a>
            <Link href="/auth/login" onClick={() => setOpen(false)} className={buttonClass("ghost", "lg", "w-full")}>
              Patient login
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
