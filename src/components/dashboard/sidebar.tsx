"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  CalendarClock,
  CalendarDays,
  ChartNoAxesCombined,
  CircleHelp,
  Clapperboard,
  Images,
  Inbox,
  LayoutDashboard,
  ListOrdered,
  Menu,
  MessageSquareText,
  Newspaper,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  UserCog,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { NavGroup } from "./nav";

const ICONS = {
  CalendarClock,
  CalendarDays,
  ChartNoAxesCombined,
  CircleHelp,
  Clapperboard,
  Images,
  Inbox,
  LayoutDashboard,
  ListOrdered,
  MessageSquareText,
  Newspaper,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  UserCog,
  Users,
  Wallet,
} as const;

export function Sidebar({ groups, clinicName, footer }: { groups: NavGroup[]; clinicName: string; footer: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(href + "/"));

  const nav = (
    <nav aria-label="Staff navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
      {groups.map((g) => (
        <div key={g.label}>
          <p className="px-3 pb-1.5 text-xs font-medium text-white/45">{g.label}</p>
          <ul className="space-y-0.5">
            {g.items.map((item) => {
              const Ico = ICONS[item.icon as keyof typeof ICONS] ?? LayoutDashboard;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                      active ? "bg-white/12 font-semibold text-white" : "text-white/70 hover:bg-white/6 hover:text-white",
                    )}
                  >
                    <Ico className={cn("size-4.5", active ? "text-marigold" : "text-white/55")} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  const brand = (
    <Link href="/admin" className="flex items-center gap-2.5 px-5 py-5">
      <span className="grid size-9 place-items-center rounded-[999px_999px_10px_10px] bg-marigold font-display text-lg font-bold text-ink">N</span>
      <span className="leading-tight">
        <span className="block font-display text-[0.95rem] font-semibold text-white">{clinicName}</span>
        <span className="block text-xs text-white/50">Clinic console</span>
      </span>
    </Link>
  );

  return (
    <>
      {/* Mobile top bar */}
      <div className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-white px-4 py-3 lg:hidden">
        <Link href="/admin" className="font-display font-semibold text-ink">
          {clinicName}
        </Link>
        <button type="button" onClick={() => setOpen(true)} className="rounded-lg p-2 text-ink hover:bg-mist" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" className="absolute inset-0 bg-ink/50" onClick={() => setOpen(false)} aria-label="Close menu" />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-ink">
            <div className="flex items-center justify-between pr-3">
              {brand}
              <button type="button" onClick={() => setOpen(false)} className="rounded-lg p-2 text-white/70 hover:bg-white/10" aria-label="Close menu">
                <X className="size-5" />
              </button>
            </div>
            {nav}
            <div className="border-t border-white/10 p-3">{footer}</div>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-ink lg:flex">
        {brand}
        {nav}
        <div className="border-t border-white/10 p-3">{footer}</div>
      </aside>
    </>
  );
}
