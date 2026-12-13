"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { NAV_LINKS, type MenuGroup } from "./nav-data";

const linkClass =
  "inline-flex h-10 items-center rounded-full px-3.5 text-[0.95rem] font-medium text-ink-soft transition-colors hover:bg-mist hover:text-ink aria-[current=page]:text-peacock";

/** Desktop navigation: treatments mega-menu + primary links with aria-current. */
export function HeaderNav({ groups }: { groups: MenuGroup[] }) {
  const pathname = usePathname();
  const isCurrent = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav aria-label="Main" className="hdr-nav hidden lg:block">
      <ul className="flex items-center gap-0.5">
        <li>
          <TreatmentsMenu groups={groups} current={isCurrent("/services")} />
        </li>
        {NAV_LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className={linkClass} aria-current={isCurrent(l.href) ? "page" : undefined}>
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function TreatmentsMenu({ groups, current }: { groups: MenuGroup[]; current: boolean }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={wrapRef}
      className="relative"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={cn(linkClass, "gap-1", current && "text-peacock")}
      >
        Treatments
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className="absolute left-0 top-full z-50 mt-3 w-[min(56rem,calc(100vw-4rem))] rounded-[1.25rem] border border-line bg-white p-6 shadow-lift"
      >
        <div className="grid grid-cols-[minmax(0,1fr)_15rem] gap-6">
          <div className="columns-3 gap-6">
          {groups.length === 0 && <p className="text-sm text-muted">Treatments will appear here once they are published.</p>}
          {groups.map((g) => (
            <div key={g.name} className="mb-5 break-inside-avoid">
              <p className="mb-1.5 text-sm font-semibold text-muted">{g.name}</p>
              <ul className="space-y-0.5">
                {g.services.slice(0, 8).map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={`/services/${s.slug}`}
                      onClick={() => setOpen(false)}
                      className="-mx-2 block rounded-lg px-2 py-1.5 text-[0.95rem] font-medium text-ink hover:bg-mist-2 hover:text-peacock"
                    >
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          </div>
          <div className="flex flex-col justify-between rounded-[999px_999px_1rem_1rem] bg-peacock px-5 pb-5 pt-12 text-white">
            <p className="font-display text-lg font-semibold leading-snug">Not sure what you need?</p>
            <p className="mt-2 text-sm text-white/80">Book a consultation. We examine, explain the options and give you a written estimate first.</p>
            <Link
              href="/services"
              onClick={() => setOpen(false)}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-full bg-white px-4 text-sm font-semibold text-peacock hover:bg-mist"
            >
              See all treatments
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
