"use client";

import { useState } from "react";
import { Copy, Plus, X } from "lucide-react";
import { Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { WEEKDAYS, hhmmToMinutes, minutesToHHMM } from "@/lib/time";
import type { ActionState } from "@/lib/validators";
import { ActionForm, FormSubmit, useActionFormState } from "./action-form";

type Window = { start: string; end: string };
export type WeekState = Record<number, Window[]>;

// Monday first, the way the clinic reads its week.
const ORDER = [1, 2, 3, 4, 5, 6, 0];

export function WeeklyScheduleEditor({
  action,
  initial,
  initialSlot,
}: {
  action: (prev: ActionState, form: FormData) => Promise<ActionState>;
  initial: WeekState;
  initialSlot: number;
}) {
  const [week, setWeek] = useState<WeekState>(initial);
  const [slot, setSlot] = useState(String(initialSlot));

  const payload = JSON.stringify({
    slotMinutes: Number(slot),
    days: ORDER.map((d) => ({ weekday: d, windows: week[d] ?? [] })),
  });

  const set = (day: number, windows: Window[]) => setWeek((w) => ({ ...w, [day]: windows }));
  const copyToWeekdays = (from: number) =>
    setWeek((w) => {
      const next = { ...w };
      for (const d of [1, 2, 3, 4, 5, 6]) if (d !== from) next[d] = (w[from] ?? []).map((x) => ({ ...x }));
      return next;
    });

  return (
    <ActionForm action={action} className="space-y-4" aria-label="Weekly hours">
      <input type="hidden" name="payload" value={payload} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          Slot length
          <Select value={slot} onChange={(e) => setSlot(e.target.value)} className="h-9 w-28 rounded-full text-sm">
            {[10, 15, 20, 30, 45, 60].map((m) => (
              <option key={m} value={m}>
                {m} min
              </option>
            ))}
          </Select>
        </label>
        <FormSubmit size="sm" pendingLabel="Saving…">
          Save weekly hours
        </FormSubmit>
      </div>
      <ul className="divide-y divide-line/70 rounded-xl border border-line">
        {ORDER.map((d) => (
          <DayRow key={d} day={d} windows={week[d] ?? []} onChange={(w) => set(d, w)} onCopy={d >= 1 && d <= 6 ? () => copyToWeekdays(d) : undefined} />
        ))}
      </ul>
    </ActionForm>
  );
}

function DayRow({ day, windows, onChange, onCopy }: { day: number; windows: Window[]; onChange: (w: Window[]) => void; onCopy?: () => void }) {
  const { state } = useActionFormState();
  const err = state?.fields?.[`day-${day}`];
  const closed = windows.length === 0;
  const input = "h-9 w-[7.5rem] rounded-lg border border-line bg-white px-2.5 text-sm tabular text-ink focus:border-peacock focus:ring-3 focus:ring-peacock/15 focus:outline-none";
  return (
    <li className={cn("grid gap-2 px-4 py-3 sm:grid-cols-[7rem_1fr_auto] sm:items-start", err && "bg-danger/5")}>
      <p className={cn("pt-1.5 text-sm font-medium", closed ? "text-muted" : "text-ink")}>{WEEKDAYS[day]}</p>
      <div className="space-y-2">
        {closed && <p className="pt-1.5 text-sm text-muted">Not working</p>}
        {windows.map((w, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor={`d${day}-${i}-s`}>
              {WEEKDAYS[day]} session {i + 1} start
            </label>
            <input id={`d${day}-${i}-s`} type="time" step={300} value={w.start} onChange={(e) => onChange(windows.map((x, j) => (j === i ? { ...x, start: e.target.value } : x)))} className={input} required />
            <span className="text-sm text-muted" aria-hidden>
              to
            </span>
            <label className="sr-only" htmlFor={`d${day}-${i}-e`}>
              {WEEKDAYS[day]} session {i + 1} end
            </label>
            <input id={`d${day}-${i}-e`} type="time" step={300} value={w.end} onChange={(e) => onChange(windows.map((x, j) => (j === i ? { ...x, end: e.target.value } : x)))} className={input} required />
            <button type="button" onClick={() => onChange(windows.filter((_, j) => j !== i))} className="rounded-lg p-1.5 text-muted hover:bg-danger/8 hover:text-danger" aria-label={`Remove ${WEEKDAYS[day]} session ${i + 1}`}>
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
        {err && <p className="text-sm text-danger">{err}</p>}
      </div>
      <div className="flex gap-1 sm:justify-end">
        <button
          type="button"
          onClick={() => {
            const last = windows[windows.length - 1];
            onChange([...windows, last ? { start: last.end, end: minutesToHHMM(Math.min(hhmmToMinutes(last.end) + 180, 23 * 60 + 30)) } : { start: "09:30", end: "13:30" }]);
          }}
          className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-sm text-peacock hover:bg-mist"
        >
          <Plus className="size-3.5" aria-hidden />
          {closed ? "Add hours" : "Add session"}
        </button>
        {onCopy && !closed && (
          <button type="button" onClick={onCopy} className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-sm text-muted hover:bg-mist hover:text-ink" title="Copy to Monday–Saturday">
            <Copy className="size-3.5" aria-hidden />
            <span className="sr-only sm:not-sr-only">Copy to Mon–Sat</span>
          </button>
        )}
      </div>
    </li>
  );
}
