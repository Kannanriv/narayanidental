"use client";

import { Loader2 } from "lucide-react";
import { minutesToLabel } from "@/lib/time";
import { cn } from "@/lib/utils";
import { groupSlots } from "@/server/appointments/slots";
import type { SlotOption } from "@/server/dashboard/actions";

/** Radio-group slot picker (native radios = keyboard operable). */
export function SlotPicker({
  slots,
  value,
  onChange,
  loading,
  name = "startAt",
  emptyText,
  doctorNames,
}: {
  slots: SlotOption[] | null;
  value: string;
  onChange: (slot: SlotOption) => void;
  loading?: boolean;
  name?: string;
  emptyText: string;
  doctorNames?: Record<string, string>;
}) {
  if (loading)
    return (
      <p className="flex items-center gap-2 py-3 text-sm text-muted" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden />
        Finding free slots
      </p>
    );
  if (!slots) return <p className="py-3 text-sm text-muted">{emptyText}</p>;
  if (!slots.length) return <p className="py-3 text-sm text-warning">No free slots on this date. Try another date or doctor.</p>;
  return (
    <fieldset className="space-y-3">
      <legend className="sr-only">Available times</legend>
      {groupSlots(slots).map((g) => (
        <div key={g.label}>
          <p className="mb-1.5 text-xs font-medium text-muted">{g.label}</p>
          <div className="flex flex-wrap gap-1.5">
            {g.items.map((s) => {
              const checked = value === s.start;
              return (
                <label
                  key={s.start}
                  className={cn(
                    "relative inline-flex h-9 cursor-pointer items-center rounded-full px-3 text-sm font-medium tabular ring-1 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-peacock",
                    checked ? "bg-peacock text-white ring-peacock" : "bg-white text-ink ring-line hover:ring-peacock/50",
                  )}
                  title={doctorNames?.[s.doctorId]}
                >
                  <input type="radio" name={name} value={s.start} checked={checked} onChange={() => onChange(s)} className="sr-only" />
                  {minutesToLabel(s.startMin)}
                </label>
              );
            })}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
