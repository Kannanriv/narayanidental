import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { hrefWith, type Params } from "./url";

/** Segmented status tabs rendered as links (server component). */
export function FilterTabs({
  tabs,
  active,
  base,
  params,
  param = "status",
  label = "Filter by status",
}: {
  tabs: { key: string; label: string; count?: number }[];
  active: string;
  base: string;
  params: Params;
  param?: string;
  label?: string;
}) {
  return (
    <nav aria-label={label} className="-mx-1 overflow-x-auto px-1 scrollbar-none">
      <ul className="inline-flex gap-1 rounded-full border border-line bg-white p-1 shadow-soft">
        {tabs.map((t) => {
          const isActive = t.key === active;
          return (
            <li key={t.key}>
              <Link
                href={hrefWith(base, params, { [param]: t.key || null })}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors",
                  isActive ? "bg-ink font-semibold text-white" : "text-ink-soft hover:bg-mist hover:text-ink",
                )}
              >
                {t.label}
                {t.count !== undefined && (
                  <span className={cn("tabular rounded-full px-1.5 text-xs", isActive ? "bg-white/15 text-white" : "bg-mist-2 text-muted")}>{t.count}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Sticky toolbar for list filters. */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("sticky top-0 z-20 -mx-4 mb-4 border-b border-line/70 bg-[#f5f8f7]/92 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10", className)}>
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">{children}</div>
    </div>
  );
}

export function Pagination({ page, pageSize, total, base, params }: { page: number; pageSize: number; total: number; base: string; params: Params }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const link = (p: number, children: ReactNode, aria: string) =>
    p < 1 || p > pages ? (
      <span aria-disabled className="rounded-lg p-2 text-line">
        {children}
      </span>
    ) : (
      <Link href={hrefWith(base, params, { page: p === 1 ? null : p })} aria-label={aria} className="rounded-lg p-2 text-ink-soft hover:bg-mist hover:text-ink">
        {children}
      </Link>
    );
  return (
    <nav aria-label="Pagination" className="mt-3 flex items-center justify-between text-sm text-muted">
      <p className="tabular">
        {from}–{to} of {total.toLocaleString("en-IN")}
      </p>
      <div className="flex items-center gap-1">
        {link(page - 1, <ChevronLeft className="size-4" aria-hidden />, "Previous page")}
        <span className="tabular px-2">
          Page {page} of {pages}
        </span>
        {link(page + 1, <ChevronRight className="size-4" aria-hidden />, "Next page")}
      </div>
    </nav>
  );
}

/** Small totals strip shown under a list's filters. */
export function TotalsStrip({ items }: { items: { label: string; value: ReactNode; tone?: "default" | "warning" | "success" }[] }) {
  return (
    <dl className="mb-4 grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-line bg-line shadow-soft sm:grid-cols-4">
      {items.map((i) => (
        <div key={i.label} className="bg-white px-4 py-3">
          <dt className="text-xs text-muted">{i.label}</dt>
          <dd
            className={cn(
              "tabular mt-0.5 font-display text-lg font-semibold",
              i.tone === "warning" ? "text-warning" : i.tone === "success" ? "text-success" : "text-ink",
            )}
          >
            {i.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
