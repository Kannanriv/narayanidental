"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Input } from "@/components/ui/form";
import type { ActionState } from "@/lib/validators";
import { ActionForm, FormActions, FormSubmit } from "./action-form";

type Row = { day: string; time: string };

/** Free-text opening hours rows ("Mon – Sat" / "9:30 AM – 1:30 PM, 4:30 PM – 8:30 PM"), shown as written on the website. */
export function HoursEditor({ action, initial }: { action: (prev: ActionState, form: FormData) => Promise<ActionState>; initial: Row[] }) {
  const [rows, setRows] = useState<(Row & { k: number })[]>(() => initial.map((r, i) => ({ ...r, k: i })));
  const [next, setNext] = useState(initial.length);
  const update = (k: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.k === k ? { ...r, ...patch } : r)));
  const move = (i: number, d: -1 | 1) =>
    setRows((rs) => {
      const n = [...rs];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });
  const btn = "rounded-md p-1.5 text-muted hover:bg-mist hover:text-ink disabled:opacity-30";
  return (
    <ActionForm action={action} className="space-y-3" aria-label="Opening hours">
      <input type="hidden" name="payload" value={JSON.stringify(rows.map(({ day, time }) => ({ day, time })))} />
      <div className="hidden grid-cols-[12rem_1fr_6rem] gap-2 text-xs font-semibold text-muted sm:grid">
        <span>Days</span>
        <span>Hours</span>
      </div>
      <ul className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.k} className="grid gap-2 sm:grid-cols-[12rem_1fr_6rem] sm:items-center">
            <Input aria-label={`Row ${i + 1} days`} value={r.day} onChange={(e) => update(r.k, { day: e.target.value })} maxLength={40} placeholder="Mon – Sat" required className="h-10" />
            <Input aria-label={`Row ${i + 1} hours`} value={r.time} onChange={(e) => update(r.k, { time: e.target.value })} maxLength={80} placeholder="9:30 AM – 1:30 PM, 4:30 PM – 8:30 PM" required className="h-10" />
            <span className="flex">
              <button type="button" className={btn} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move row ${i + 1} up`}>
                <ArrowUp className="size-4" aria-hidden />
              </button>
              <button type="button" className={btn} disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move row ${i + 1} down`}>
                <ArrowDown className="size-4" aria-hidden />
              </button>
              <button type="button" className="rounded-md p-1.5 text-muted hover:bg-danger/8 hover:text-danger" onClick={() => setRows((rs) => rs.filter((x) => x.k !== r.k))} aria-label={`Remove row ${i + 1}`}>
                <X className="size-4" aria-hidden />
              </button>
            </span>
          </li>
        ))}
      </ul>
      <FormActions className="justify-between">
        <button
          type="button"
          onClick={() => {
            setRows((rs) => [...rs, { day: "", time: "", k: next }]);
            setNext((n) => n + 1);
          }}
          className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm text-peacock hover:bg-mist"
          disabled={rows.length >= 10}
        >
          <Plus className="size-4" aria-hidden />
          Add row
        </button>
        <FormSubmit size="sm" pendingLabel="Saving…">
          Save hours
        </FormSubmit>
      </FormActions>
      <p className="text-xs text-muted">Shown on the website as written. Booking slots come from each doctor&apos;s weekly hours under Schedules.</p>
    </ActionForm>
  );
}
