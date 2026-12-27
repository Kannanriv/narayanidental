"use client";

import { useState } from "react";
import {
  AlignHorizontalJustifyCenter,
  Baby,
  Check,
  CirclePlus,
  LayoutGrid,
  Search,
  SmilePlus,
  Sparkles,
  Stethoscope,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Input } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import type { Need, NeedKey } from "./needs";

const ICON: Record<NeedKey, LucideIcon> = {
  checkup: Stethoscope,
  pain: Zap,
  cleaning: Sparkles,
  missing: CirclePlus,
  straighten: AlignHorizontalJustifyCenter,
  smile: SmilePlus,
  child: Baby,
  other: LayoutGrid,
};

/**
 * Step 1: needs in patients' words. A need with one treatment picks it straight away (`onPick(id, true)`);
 * one with several opens a short list below the tiles with the safe choice marked.
 */
export function NeedPicker({
  needs,
  needKey,
  onNeed,
  serviceId,
  onPick,
}: {
  needs: Need[];
  needKey: NeedKey | null;
  onNeed: (key: NeedKey) => void;
  serviceId: string | null;
  onPick: (serviceId: string, advance: boolean, reason?: string) => void;
}) {
  const [query, setQuery] = useState("");
  const open = needs.find((n) => n.key === needKey) ?? null;
  const q = query.trim().toLowerCase();
  const list = open ? open.services.filter((s) => open.key !== "other" || !q || s.name.toLowerCase().includes(q)) : [];

  return (
    <>
      <div role="group" aria-label="What do you need?" className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {needs.map((n) => {
          const Icon = ICON[n.key];
          const on = needKey === n.key;
          return (
            <button
              key={n.key}
              type="button"
              aria-pressed={on}
              onClick={() => {
                onNeed(n.key);
                setQuery("");
                if (n.services.length === 1) onPick(n.services[0].id, true, n.reason);
                else if (n.recommendedId && n.key !== "other") onPick(n.recommendedId, false, n.reason);
              }}
              className={cn(
                "group flex min-h-[5.5rem] flex-col items-start justify-between gap-3 rounded-2xl border bg-white p-3.5 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock motion-reduce:hover:translate-y-0",
                on ? "border-peacock ring-1 ring-peacock" : "border-line hover:border-peacock/40",
              )}
            >
              <span className={cn("grid size-9 place-items-center rounded-xl transition-colors", on ? "bg-peacock text-white" : "bg-mist text-peacock")}>
                <Icon className="size-[1.15rem]" aria-hidden />
              </span>
              <span>
                <span className="block text-[0.95rem] font-semibold leading-tight text-ink">{n.label}</span>
                <span className="mt-0.5 block text-xs text-muted">{n.hint}</span>
              </span>
            </button>
          );
        })}
      </div>

      {open && open.services.length > 1 && (
        <fieldset className="mt-6 animate-fade motion-reduce:animate-none">
          <legend className="mb-3 text-sm font-semibold text-ink">{open.key === "other" ? "All treatments" : `${open.label}: choose one`}</legend>
          {open.key === "other" && (
            <div className="relative mb-3">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
              <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search treatments" aria-label="Search treatments" className="h-10 pl-10" />
            </div>
          )}
          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            {list.length === 0 && <p className="px-4 py-3 text-sm text-ink-soft">No treatment matches &ldquo;{query}&rdquo;.</p>}
            {list.map((s, i) => {
              const checked = serviceId === s.id;
              return (
                <label
                  key={s.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors has-[:focus-visible]:bg-mist-2 hover:bg-mist-2",
                    i > 0 && "border-t border-line/70",
                    checked && "bg-peacock/[0.04]",
                  )}
                >
                  <input type="radio" name="service" value={s.id} checked={checked} onChange={() => onPick(s.id, false)} className="sr-only" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[0.95rem] font-medium text-ink">{s.name}</span>
                    <span className="block text-xs text-muted">About {s.durationMins} min</span>
                  </span>
                  {s.id === open.recommendedId && open.key !== "other" && (
                    <span className="rounded-full bg-marigold/15 px-2 py-0.5 text-[0.7rem] font-semibold text-warning">Recommended</span>
                  )}
                  <span
                    aria-hidden
                    className={cn("grid size-5 shrink-0 place-items-center rounded-full border-2", checked ? "border-peacock bg-peacock text-white" : "border-line")}
                  >
                    {checked && <Check className="size-3" strokeWidth={3.5} />}
                  </span>
                </label>
              );
            })}
          </div>
          {open.key === "pain" && <p className="mt-2 text-sm text-muted">Not sure? A consultation finds the cause first.</p>}
        </fieldset>
      )}
    </>
  );
}
