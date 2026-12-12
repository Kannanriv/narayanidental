import Link from "next/link";
import type { ReactNode } from "react";
import { AlertTriangle, Lock, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MedicalAlert } from "@/server/clinical/alerts";

/** Link-based tabs with aria-current; scrolls horizontally on narrow screens. */
export function LinkTabs({ tabs, current, label }: { tabs: { key: string; label: string; href: string; count?: number }[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className="scrollbar-none -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1 border-b border-line">
        {tabs.map((t) => {
          const active = t.key === current;
          return (
            <li key={t.key}>
              <Link
                href={t.href}
                scroll={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm transition-colors",
                  active ? "border-peacock font-semibold text-ink" : "border-transparent text-muted hover:border-line hover:text-ink",
                )}
              >
                {t.label}
                {t.count ? <span className="tabular rounded-full bg-mist px-1.5 text-xs font-medium text-ink-soft">{t.count}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Safety alerts from the medical history — shown wherever a clinician sees the patient. */
export function MedicalAlerts({ alerts, compact, emptyText }: { alerts: MedicalAlert[]; compact?: boolean; emptyText?: string }) {
  if (!alerts.length)
    return emptyText ? <p className="text-sm text-muted">{emptyText}</p> : null;
  const high = alerts.some((a) => a.severity === "high");
  return (
    <div
      role="note"
      aria-label="Medical alerts"
      className={cn(
        "flex flex-wrap items-center gap-1.5",
        !compact && "rounded-xl border px-3 py-2",
        !compact && (high ? "border-danger/25 bg-danger/5" : "border-warning/25 bg-warning/5"),
      )}
    >
      {!compact && (
        <span className={cn("mr-1 inline-flex items-center gap-1 text-sm font-semibold", high ? "text-danger" : "text-warning")}>
          {high ? <ShieldAlert className="size-4" aria-hidden /> : <AlertTriangle className="size-4" aria-hidden />}
          Medical alerts
        </span>
      )}
      {alerts.map((a, i) => (
        <span
          key={i}
          title={a.detail}
          className={cn(
            "inline-flex max-w-full items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset",
            a.severity === "high" ? "bg-danger/8 text-danger ring-danger/25" : "bg-warning/8 text-warning ring-warning/25",
          )}
        >
          <span className="truncate">
            {a.label}
            {a.detail && a.label === "Allergy" ? `: ${a.detail}` : ""}
          </span>
        </span>
      ))}
    </div>
  );
}

export function ClinicalLocked() {
  return (
    <div className="flex items-start gap-3 rounded-[var(--radius-card)] border border-dashed border-line bg-white/70 px-5 py-6 text-sm">
      <Lock className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
      <div>
        <p className="font-medium text-ink">Clinical records are visible to doctors</p>
        <p className="mt-0.5 text-muted">Ask a doctor or the clinic administrator if you need details from this section.</p>
      </div>
    </div>
  );
}

export function Section({ title, actions, children, className, description }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; description?: ReactNode }) {
  return (
    <section className={cn("rounded-[var(--radius-card)] border border-line bg-white shadow-soft", className)}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="font-sans text-[0.95rem] font-semibold tracking-tight text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

/** Toast-like banner for ?saved= / ?created= query flags. */
export function Notice({ tone = "success", children }: { tone?: "success" | "warning" | "danger"; children: ReactNode }) {
  return (
    <p
      role="status"
      className={cn(
        "mb-4 rounded-xl border px-4 py-2.5 text-sm",
        tone === "success" && "border-success/20 bg-success/5 text-success",
        tone === "warning" && "border-warning/25 bg-warning/5 text-warning",
        tone === "danger" && "border-danger/20 bg-danger/5 text-danger",
      )}
    >
      {children}
    </p>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-lg bg-mist", className)} />;
}

/** Simple numbered pagination using links. */
export function Pager({ page, pageSize, total, href }: { page: number; pageSize: number; total: number; href: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const btn = "inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium ring-1 ring-line bg-white hover:bg-mist-2";
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3 text-sm text-muted">
      <span className="tabular">
        {from}–{to} of {total}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link className={btn} href={href(page - 1)} rel="prev">
            Previous
          </Link>
        ) : (
          <span className={cn(btn, "pointer-events-none opacity-40")} aria-disabled>
            Previous
          </span>
        )}
        {page < pages ? (
          <Link className={btn} href={href(page + 1)} rel="next">
            Next
          </Link>
        ) : (
          <span className={cn(btn, "pointer-events-none opacity-40")} aria-disabled>
            Next
          </span>
        )}
      </div>
    </nav>
  );
}
