"use client";

import { useActionState } from "react";
import { FormMessage } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { rescheduleAppointmentAction } from "@/server/portal/actions";

export type SlotGroup = { label: string; items: { iso: string; label: string }[] };

/** Slots are submit buttons: picking one moves the appointment (server re-validates availability). */
export function ReschedulePicker({ appointmentId, groups, dayLabel }: { appointmentId: string; groups: SlotGroup[]; dayLabel: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(rescheduleAppointmentAction, null);

  return (
    <form action={action} aria-busy={pending}>
      <input type="hidden" name="appointmentId" value={appointmentId} />
      <FormMessage state={state} />
      <div className={cn("space-y-6", state?.error && "mt-4", pending && "pointer-events-none opacity-60")}>
        {groups.map((g) => (
          <fieldset key={g.label}>
            <legend className="mb-2.5 text-sm font-medium text-muted">{g.label}</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
              {g.items.map((s) => (
                <button
                  key={s.iso}
                  type="submit"
                  name="startAt"
                  value={s.iso}
                  aria-label={`Move to ${dayLabel}, ${s.label}`}
                  className="tabular h-11 rounded-xl bg-white text-sm font-semibold text-ink ring-1 ring-line transition-colors hover:bg-peacock hover:text-white hover:ring-peacock focus-visible:bg-peacock focus-visible:text-white"
                >
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </form>
  );
}
