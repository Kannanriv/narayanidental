"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type PickedPatient = { id: string; name: string; code: string; phone: string };

/**
 * Accessible patient combobox. `search` is a server action returning up to ~8 matches.
 * Arrow keys move, Enter picks, Esc closes.
 */
export function PatientPicker({
  search,
  value,
  onChange,
  name,
  invalid,
  inputId,
}: {
  search: (q: string) => Promise<PickedPatient[]>;
  value: PickedPatient | null;
  onChange: (p: PickedPatient | null) => void;
  /** When set, submits the patient id under this name. */
  name?: string;
  invalid?: boolean;
  inputId?: string;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PickedPatient[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pending, start] = useTransition();
  const listId = useId();
  const reqRef = useRef(0);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const req = ++reqRef.current;
    const t = setTimeout(() => {
      start(async () => {
        const res = await search(term);
        if (req === reqRef.current) {
          setHits(res);
          setActive(0);
          setOpen(true);
        }
      });
    }, 220);
    return () => clearTimeout(t);
  }, [q, search]);

  if (value) {
    return (
      <div className={cn("flex items-center justify-between gap-3 rounded-xl border bg-mist-2 px-3.5 py-2.5", invalid ? "border-danger" : "border-line")}>
        {name && <input type="hidden" name={name} value={value.id} />}
        <div className="min-w-0">
          <p className="truncate font-medium text-ink">{value.name}</p>
          <p className="tabular text-sm text-muted">
            {value.code}, {value.phone}
          </p>
        </div>
        <button type="button" onClick={() => onChange(null)} className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-ink" aria-label="Change patient">
          <X className="size-4" aria-hidden />
        </button>
      </div>
    );
  }

  const pick = (p: PickedPatient) => {
    onChange(p);
    setQ("");
    setHits([]);
    setOpen(false);
  };

  return (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        id={inputId}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-invalid={invalid || undefined}
        aria-activedescendant={open && hits[active] ? `${listId}-${active}` : undefined}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          if (e.target.value.trim().length < 2) setOpen(false);
        }}
        onFocus={() => hits.length && setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (!open) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(hits.length - 1, a + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(0, a - 1));
          } else if (e.key === "Enter" && hits[active]) {
            e.preventDefault();
            pick(hits[active]);
          } else if (e.key === "Escape") setOpen(false);
        }}
        placeholder="Search by name, phone or patient ID"
        autoComplete="off"
        className={cn(
          "block h-11 w-full rounded-xl border bg-white pr-10 pl-10 text-[0.95rem] text-ink placeholder:text-muted/70 focus:border-peacock focus:ring-3 focus:ring-peacock/15 focus:outline-none",
          invalid ? "border-danger" : "border-line",
        )}
      />
      {pending && <Loader2 className="absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" aria-hidden />}
      {open && (
        <ul id={listId} role="listbox" className="absolute z-30 mt-1.5 max-h-72 w-full overflow-auto rounded-xl border border-line bg-white p-1 shadow-lift">
          {hits.length === 0 ? (
            <li className="px-3 py-2.5 text-sm text-muted">No patients match “{q}”. Register them from Patients first.</li>
          ) : (
            hits.map((h, i) => (
              <li
                key={h.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(h);
                }}
                onMouseEnter={() => setActive(i)}
                className={cn("cursor-pointer rounded-lg px-3 py-2", i === active ? "bg-mist" : "")}
              >
                <span className="block font-medium text-ink">{h.name}</span>
                <span className="tabular block text-sm text-muted">
                  {h.code}, {h.phone}
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
