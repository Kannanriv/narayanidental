"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, UserPlus } from "lucide-react";
import { Avatar } from "@/components/ui/misc";
import { cn } from "@/lib/utils";

export type SwitcherPatient = { id: string; name: string; relation: string };

/** Pages whose content is per-patient and safe to re-open for another family member. */
function switchTarget(pathname: string) {
  const depth = pathname.split("/").filter(Boolean).length;
  if (depth <= 2 && pathname !== "/portal/register") return pathname;
  return "/portal";
}

export function FamilySwitcher({ patients }: { patients: SwitcherPatient[] }) {
  const pathname = usePathname();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const active = patients.find((p) => p.id === sp.get("p")) ?? patients.find((p) => p.relation === "Self") ?? patients[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!active) return null;
  const target = switchTarget(pathname);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={menuId}
        className="flex items-center gap-2 rounded-full bg-white py-1 pr-3 pl-1 text-left ring-1 ring-line transition-colors hover:ring-peacock/40"
      >
        <Avatar name={active.name} size={30} />
        <span className="min-w-0 leading-tight">
          <span className="sr-only">Viewing records for </span>
          <span className="block max-w-[9rem] truncate text-sm font-semibold text-ink">{active.name}</span>
          <span className="block text-[0.7rem] text-muted">{active.relation === "Self" ? "You" : active.relation}</span>
        </span>
        <ChevronDown className={cn("size-4 text-muted transition-transform", open && "rotate-180")} aria-hidden />
      </button>

      {open && (
        <div
          id={menuId}
          className="absolute right-0 z-50 mt-2 w-72 origin-top-right animate-fade overflow-hidden rounded-2xl border border-line bg-white shadow-lift"
        >
          <p className="px-4 pt-3 pb-1 text-xs font-medium text-muted">Switch family member</p>
          <ul className="px-2 pb-2">
            {patients.map((p) => {
              const current = p.id === active.id;
              return (
                <li key={p.id}>
                  <Link
                    href={`${target}?p=${encodeURIComponent(p.id)}`}
                    onClick={() => setOpen(false)}
                    aria-current={current ? "true" : undefined}
                    className={cn("flex items-center gap-3 rounded-xl px-2 py-2", current ? "bg-peacock/8" : "hover:bg-mist-2")}
                  >
                    <Avatar name={p.name} size={34} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">{p.name}</span>
                      <span className="block text-xs text-muted">{p.relation === "Self" ? "You" : p.relation}</span>
                    </span>
                    {current && <Check className="size-4 text-peacock" aria-label="Currently viewing" />}
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link
            href="/portal/register?new=1"
            onClick={() => setOpen(false)}
            className="flex items-center gap-3 border-t border-line px-4 py-3 text-sm font-medium text-peacock hover:bg-mist-2"
          >
            <UserPlus className="size-4" aria-hidden />
            Add a family member
          </Link>
        </div>
      )}
    </div>
  );
}
