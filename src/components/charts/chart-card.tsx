"use client";

import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export type TableSpec = { columns: { label: string; align?: "left" | "right" }[]; rows: (string | number)[][] };

/**
 * Card around a chart: title, a one-line caption explaining what's measured,
 * and a "View as table" toggle so the numbers are never chart-only.
 */
export function ChartCard({
  title,
  caption,
  table,
  children,
  empty,
  className,
  legend,
}: {
  title: string;
  caption: string;
  table: TableSpec;
  children: ReactNode;
  empty?: string | null;
  className?: string;
  legend?: ReactNode;
}) {
  const [asTable, setAsTable] = useState(false);
  const id = useId();
  return (
    <figure className={cn("flex flex-col rounded-[var(--radius-card)] border border-line bg-white shadow-soft", className)} aria-labelledby={`${id}-t`}>
      <div className="flex items-start justify-between gap-3 px-5 pt-4">
        <div className="min-w-0">
          <h2 id={`${id}-t`} className="text-base font-semibold">
            {title}
          </h2>
          <figcaption className="mt-0.5 text-sm text-muted">{caption}</figcaption>
        </div>
        {!empty && (
          <button
            type="button"
            onClick={() => setAsTable((v) => !v)}
            aria-pressed={asTable}
            className="shrink-0 rounded-full px-3 py-1 text-xs font-medium text-peacock ring-1 ring-line hover:bg-mist"
          >
            {asTable ? "View as chart" : "View as table"}
          </button>
        )}
      </div>
      {legend && !asTable && !empty && <div className="px-5 pt-3">{legend}</div>}
      <div className="flex-1 px-3 pt-3 pb-4">
        {empty ? (
          <p className="grid h-56 place-items-center px-6 text-center text-sm text-muted">{empty}</p>
        ) : asTable ? (
          <div className="max-h-72 overflow-auto px-2">
            <table className="tabular w-full text-sm">
              <thead className="sticky top-0 bg-white text-xs text-muted">
                <tr>
                  {table.columns.map((c) => (
                    <th key={c.label} scope="col" className={cn("border-b border-line py-1.5 font-semibold", c.align === "right" ? "text-right" : "text-left")}>
                      {c.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r, i) => (
                  <tr key={i} className="border-b border-line/60 last:border-0">
                    {r.map((cell, j) => (
                      <td key={j} className={cn("py-1.5", table.columns[j]?.align === "right" ? "text-right text-ink" : "text-ink-soft")}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div aria-hidden>{children}</div>
        )}
      </div>
    </figure>
  );
}

export function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
      {items.map((i) => (
        <li key={i.label} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: i.color }} aria-hidden />
          {i.label}
        </li>
      ))}
    </ul>
  );
}

/** Tooltip body shared by all charts. */
export function TipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="rounded-lg border border-line bg-white px-3 py-2 text-xs shadow-lift">
      <p className="mb-1 font-semibold text-ink">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="tabular flex items-center justify-between gap-4 text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            {r.color && <span className="size-2 rounded-sm" style={{ background: r.color }} aria-hidden />}
            {r.label}
          </span>
          <span className="font-semibold text-ink">{r.value}</span>
        </p>
      ))}
    </div>
  );
}
