"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useRef } from "react";
import { CalendarPlus, Ellipsis, LogOut, MessageSquareHeart, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { patientLogoutAction } from "@/server/auth/actions";
import { PORTAL_NAV, isActivePath } from "./nav";

/** Keeps the active family member (`?p=`) when moving between portal sections. */
export function usePortalHref() {
  const sp = useSearchParams();
  const p = sp.get("p");
  return (href: string) => (p ? `${href}${href.includes("?") ? "&" : "?"}p=${encodeURIComponent(p)}` : href);
}

/** Desktop / tablet section tabs under the header. */
export function PortalTopNav() {
  const pathname = usePathname();
  const href = usePortalHref();
  return (
    <nav aria-label="Portal sections" className="hidden md:block">
      <ul className="scrollbar-none -mb-px flex gap-1 overflow-x-auto">
        {PORTAL_NAV.map((item) => {
          const active = isActivePath(pathname, item.href);
          return (
            <li key={item.href}>
              <Link
                href={href(item.href)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-12 items-center gap-2 rounded-t-lg px-3 text-sm whitespace-nowrap transition-colors",
                  active ? "font-semibold text-peacock" : "text-ink-soft hover:text-ink",
                )}
              >
                <item.icon className="size-4" aria-hidden />
                {item.label}
                {active && <span aria-hidden className="absolute inset-x-3 bottom-0 h-[3px] rounded-t-full bg-peacock" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const TAB_ITEMS = ["/portal", "/portal/appointments", "/portal/invoices"];

/** Phone bottom tab bar: three primary sections, a central Book button and a "More" sheet. */
export function PortalTabBar() {
  const pathname = usePathname();
  const href = usePortalHref();
  const sheet = useRef<HTMLDialogElement>(null);
  const tabs = PORTAL_NAV.filter((i) => TAB_ITEMS.includes(i.href));
  const more = PORTAL_NAV.filter((i) => !TAB_ITEMS.includes(i.href));
  const moreActive = more.some((i) => isActivePath(pathname, i.href)) || pathname.startsWith("/portal/review");

  const tab = (item: (typeof PORTAL_NAV)[number]) => {
    const active = isActivePath(pathname, item.href);
    return (
      <li key={item.href} className="flex-1">
        <Link
          href={href(item.href)}
          aria-current={active ? "page" : undefined}
          className={cn("flex h-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium", active ? "text-peacock" : "text-muted")}
        >
          <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors", active && "bg-peacock/10")}>
            <item.icon className="size-[1.2rem]" aria-hidden />
          </span>
          {item.short ?? item.label}
        </Link>
      </li>
    );
  };

  return (
    <>
      <nav
        aria-label="Portal sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden no-print"
      >
        <ul className="flex h-16 items-stretch">
          {tabs.slice(0, 2).map(tab)}
          <li className="flex flex-1 items-center justify-center">
            <Link
              href={href("/portal/book")}
              className="flex size-12 -translate-y-3 items-center justify-center rounded-full bg-marigold text-ink shadow-lift ring-4 ring-enamel"
            >
              <CalendarPlus className="size-5" aria-hidden />
              <span className="sr-only">Book a visit</span>
            </Link>
          </li>
          {tabs.slice(2).map(tab)}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => sheet.current?.showModal()}
              aria-haspopup="dialog"
              className={cn("flex h-full w-full flex-col items-center justify-center gap-1 text-[0.7rem] font-medium", moreActive ? "text-peacock" : "text-muted")}
            >
              <span className={cn("flex h-7 w-12 items-center justify-center rounded-full", moreActive && "bg-peacock/10")}>
                <Ellipsis className="size-[1.2rem]" aria-hidden />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>

      <dialog
        ref={sheet}
        aria-label="More sections"
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-0 mt-auto w-full max-w-none rounded-t-[1.5rem] bg-white p-0 text-ink-soft shadow-lift backdrop:bg-ink/40 md:hidden"
      >
        <div className="px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+1rem)]">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden />
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-base font-semibold">More</h2>
            <button type="button" onClick={() => sheet.current?.close()} className="rounded-full p-2 text-muted hover:bg-mist" aria-label="Close">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <ul className="grid grid-cols-3 gap-2">
            {more.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={href(item.href)}
                    onClick={() => sheet.current?.close()}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-2xl px-2 py-4 text-sm",
                      active ? "bg-peacock/8 font-semibold text-peacock" : "bg-mist-2 text-ink",
                    )}
                  >
                    <item.icon className="size-5" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <Link
                href={href("/portal/review")}
                onClick={() => sheet.current?.close()}
                className="flex flex-col items-center gap-2 rounded-2xl bg-mist-2 px-2 py-4 text-sm text-ink"
              >
                <MessageSquareHeart className="size-5" aria-hidden />
                Write a review
              </Link>
            </li>
          </ul>
          <form action={patientLogoutAction} className="mt-4">
            <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-full ring-1 ring-line text-sm font-semibold text-ink">
              <LogOut className="size-4" aria-hidden />
              Sign out
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
