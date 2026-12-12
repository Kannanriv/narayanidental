import Link from "next/link";
import type { ReactNode } from "react";
import { CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";

export function PageHeading({ title, description, actions, className }: { title: string; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-end justify-between gap-4 md:mb-8", className)}>
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-semibold md:text-[2.1rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-[0.95rem] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SectionHeading({ title, action, id }: { title: string; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 id={id} className="text-lg font-semibold">
        {title}
      </h2>
      {action}
    </div>
  );
}

export function Notice({ tone = "success", children, className }: { tone?: "success" | "info"; children: ReactNode; className?: string }) {
  const Ico = tone === "success" ? CircleCheck : Info;
  return (
    <div
      role="status"
      className={cn(
        "mb-6 flex items-start gap-3 rounded-2xl px-4 py-3 text-sm",
        tone === "success" ? "bg-success/8 text-success" : "bg-peacock/8 text-peacock",
        className,
      )}
    >
      <Ico className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

/** Accessible progress bar (value / max). */
export function Progress({ value, max, label, className }: { value: number; max: number; label: string; className?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className={className}>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={`${value} of ${max} done`}
        className="h-2 overflow-hidden rounded-full bg-mist"
      >
        <div className="h-full rounded-full bg-lagoon transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-xl bg-mist", className)} />;
}

/** Tab-like segmented links (server-rendered filters). */
export function Segmented({ items, label }: { items: { href: string; label: string; active: boolean; count?: number }[]; label: string }) {
  return (
    <nav aria-label={label} className="mb-5 inline-flex rounded-full bg-mist p-1">
      {items.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={i.active ? "page" : undefined}
          className={cn(
            "flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors",
            i.active ? "bg-white text-ink shadow-soft" : "text-ink-soft hover:text-ink",
          )}
        >
          {i.label}
          {typeof i.count === "number" && (
            <span className={cn("tabular rounded-full px-1.5 text-xs", i.active ? "bg-peacock/10 text-peacock" : "bg-white/70 text-muted")}>{i.count}</span>
          )}
        </Link>
      ))}
    </nav>
  );
}
