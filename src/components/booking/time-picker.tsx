"use client";

import { Loader2 } from "lucide-react";
import { groupSlots } from "@/server/appointments/slots";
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
          <div className="space-y-4">
            {groupSlots(slots).map((g) => (
              <fieldset key={g.label} className="sm:flex sm:gap-4">
                <legend className="float-left mb-2 w-24 shrink-0 pt-2 text-xs font-semibold uppercase tracking-wide text-muted sm:mb-0">
                  {g.label}
                  {sel && <span className="sr-only">, {sel.weekdayLong} {sel.day} {sel.monthLong}</span>}
                </legend>
                <div className="clear-left flex flex-wrap gap-2 sm:clear-none">
                  {g.items.map((s) => (
                    <label
                      key={s.startISO}
                      className="flex h-9 cursor-pointer items-center rounded-full border border-line px-3.5 text-sm font-medium text-ink tabular transition-colors hover:border-peacock/50 has-[:checked]:border-peacock has-[:checked]:bg-peacock has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-peacock"
                    >
                      <input type="radio" name="slot" value={s.startISO} checked={slot?.startISO === s.startISO} onChange={() => onSlot(s)} className="sr-only" />
                      {s.label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
