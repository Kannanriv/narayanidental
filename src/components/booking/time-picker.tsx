"use client";

import { useState } from "react";
import { Loader2, Moon, Sun, Sunrise, type LucideIcon } from "lucide-react";
import type { DayAvailability, SlotOption } from "@/server/appointments/actions";
import { cn } from "@/lib/utils";
import { dateParts } from "./types";

/** Step 3: one row of small date pills, then time chips grouped by part of day. */
export function TimePicker({
  days,
  dateStr,
  onDate,
  slots,
  loadingSlots,
  slot,
  onSlot,
}: {
  days: DayAvailability[];
  dateStr: string | null;
  onDate: (dateStr: string) => void;
  slots: SlotOption[] | null;
  loadingSlots: boolean;
  slot: SlotOption | null;
  onSlot: (slot: SlotOption) => void;
}) {
  const sel = dateStr ? dateParts(dateStr) : null;
  const monthLabel = sel ? `${sel.monthLong} ${dateStr!.slice(0, 4)}` : "";

  return (
    <div className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <fieldset className="min-w-0">
        <legend className="mb-3 text-sm font-semibold text-ink">{monthLabel || "Date"}</legend>
        <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {days.map((d) => {
            const p = dateParts(d.dateStr);
            const disabled = d.count === 0;
            const checked = dateStr === d.dateStr;
            return (
              <label
                key={d.dateStr}
                className={cn(
                  "flex w-[3.25rem] shrink-0 flex-col items-center rounded-xl py-2 text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-peacock",
                  disabled ? "cursor-not-allowed text-muted/50" : checked ? "cursor-pointer bg-peacock text-white" : "cursor-pointer text-ink hover:bg-mist",
                )}
              >
                <input type="radio" name="date" value={d.dateStr} checked={checked} disabled={disabled} onChange={() => onDate(d.dateStr)} className="sr-only" />
                <span className={cn("text-[0.68rem] font-medium uppercase tracking-wide", checked ? "text-white/75" : "text-muted")}>{p.weekday}</span>
                <span className={cn("text-lg font-semibold leading-tight tabular", disabled && "line-through decoration-1")}>{p.day}</span>
                <span className="sr-only">
                  {p.weekdayLong} {p.day} {p.monthLong}, {disabled ? "no times available" : `${d.count} times available`}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-4 border-t border-line pt-4" aria-live="polite">
        {loadingSlots || (dateStr && slots === null) ? (
          <p className="flex items-center gap-2 text-sm text-ink-soft" role="status">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Checking times…
          </p>
        ) : slots && slots.length === 0 ? (
          <p className="text-sm text-ink-soft">That day just filled up. Please choose another date.</p>
        ) : slots ? (
          <SlotsByPeriod slots={slots} slot={slot} onSlot={onSlot} dayLabel={sel ? `${sel.weekdayLong} ${sel.day} ${sel.monthLong}` : ""} />
        ) : null}
      </div>
    </div>
  );
}

const PERIODS: { key: string; label: string; icon: LucideIcon; from: number; to: number }[] = [
  { key: "morning", label: "Morning", icon: Sunrise, from: 0, to: 12 * 60 },
  { key: "afternoon", label: "Afternoon", icon: Sun, from: 12 * 60, to: 17 * 60 },
  { key: "evening", label: "Evening", icon: Moon, from: 17 * 60, to: 24 * 60 },
];

/** Morning / Afternoon / Evening as tabs, one period's times at a time in an even grid. */
function SlotsByPeriod({ slots, slot, onSlot, dayLabel }: { slots: SlotOption[]; slot: SlotOption | null; onSlot: (s: SlotOption) => void; dayLabel: string }) {
  const groups = PERIODS.map((p) => ({ ...p, items: slots.filter((s) => s.startMin >= p.from && s.startMin < p.to) }));
  const [chosen, setChosen] = useState<string | null>(null);
  // The chosen tab if it has times, else the one holding the picked time, else the first with times.
  const active =
    groups.find((g) => g.key === chosen && g.items.length > 0) ??
    groups.find((g) => slot && g.items.some((s) => s.startISO === slot.startISO)) ??
    groups.find((g) => g.items.length > 0)!;

  return (
    <div>
      <div role="tablist" aria-label="Part of the day" className="grid grid-cols-3 gap-1 rounded-2xl bg-mist-2 p-1">
        {groups.map((g) => {
          const Icon = g.icon;
          const on = g.key === active.key;
          const empty = g.items.length === 0;
          return (
            <button
              key={g.key}
              type="button"
              role="tab"
              aria-selected={on}
              disabled={empty}
              onClick={() => setChosen(g.key)}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl px-2 py-2 transition-[background-color,box-shadow] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peacock sm:flex-row sm:justify-center sm:gap-2",
                on ? "bg-white shadow-soft" : empty ? "cursor-not-allowed opacity-45" : "hover:bg-white/60",
              )}
            >
              <Icon className={cn("size-4", on ? "text-marigold" : "text-muted")} aria-hidden />
              <span className={cn("text-sm font-semibold", on ? "text-ink" : "text-ink-soft")}>{g.label}</span>
              <span className="text-xs text-muted tabular">{empty ? "Full" : `${g.items.length} free`}</span>
            </button>
          );
        })}
      </div>

      <fieldset role="tabpanel" className="mt-4 min-w-0">
        <legend className="sr-only">
          {active.label} times{dayLabel && `, ${dayLabel}`}
        </legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {active.items.map((s) => {
            const [time, ampm] = s.label.split(" ");
            return (
              <label
                key={s.startISO}
                className="flex h-11 cursor-pointer items-center justify-center gap-1 rounded-xl border border-line bg-white text-ink tabular transition-colors hover:border-peacock/50 has-[:checked]:border-peacock has-[:checked]:bg-peacock has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-peacock"
              >
                <input type="radio" name="slot" value={s.startISO} checked={slot?.startISO === s.startISO} onChange={() => onSlot(s)} className="sr-only" />
                <span className="text-[0.95rem] font-semibold">{time}</span>
                <span className="text-[0.7rem] font-medium opacity-70">{ampm}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
