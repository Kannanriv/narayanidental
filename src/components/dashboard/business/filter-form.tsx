"use client";

import Form from "next/form";
import { useRef, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * GET filter form with client-side navigation. Selects and date inputs apply immediately;
 * the search box applies on Enter. Pass hidden inputs for params that must survive (e.g. status).
 */
export function FilterForm({ action, children, className, clearHref }: { action: string; children: ReactNode; className?: string; clearHref?: string }) {
  const ref = useRef<HTMLFormElement>(null);
  return (
    <Form
      ref={ref}
      action={action}
      className={cn("flex flex-wrap items-end gap-2", className)}
      onChange={(e) => {
        const t = e.target as HTMLElement;
        if (t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type === "date")) ref.current?.requestSubmit();
      }}
    >
      {children}
      {clearHref && (
        <Link href={clearHref} className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm text-muted hover:bg-mist hover:text-ink">
          <X className="size-3.5" aria-hidden />
          Clear
        </Link>
      )}
    </Form>
  );
}

const small =
  "h-9 rounded-full border border-line bg-white px-3.5 text-sm text-ink shadow-[0_1px_0_rgb(15_42_51/0.03)] focus:border-peacock focus:outline-none focus:ring-3 focus:ring-peacock/15";

export function SearchBox({ name = "q", defaultValue, placeholder, label }: { name?: string; defaultValue?: string; placeholder: string; label: string }) {
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{label}</span>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" aria-hidden />
      <input type="search" name={name} defaultValue={defaultValue} placeholder={placeholder} className={cn(small, "w-full pl-9")} />
    </label>
  );
}

export function FilterSelect({
  name,
  label,
  defaultValue,
  options,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <select name={name} defaultValue={defaultValue} aria-label={label} className={cn(small, "appearance-none pr-8")}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function DateRangeInputs({ from, to, fromName = "from", toName = "to" }: { from?: string; to?: string; fromName?: string; toName?: string }) {
  return (
    <fieldset className="flex items-center gap-1.5">
      <legend className="sr-only">Date range</legend>
      <label>
        <span className="sr-only">From date</span>
        <input type="date" name={fromName} defaultValue={from} max={to || undefined} className={cn(small, "tabular w-[9.5rem] px-3")} />
      </label>
      <span className="text-sm text-muted" aria-hidden>
        to
      </span>
      <label>
        <span className="sr-only">To date</span>
        <input type="date" name={toName} defaultValue={to} min={from || undefined} className={cn(small, "tabular w-[9.5rem] px-3")} />
      </label>
    </fieldset>
  );
}
