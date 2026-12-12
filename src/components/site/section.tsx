import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Section heading: display title + optional lead paragraph + optional right-aligned action. */
export function SectionHeading({
  id,
  title,
  lead,
  action,
  className,
  as: As = "h2",
  tone = "light",
}: {
  id?: string;
  title: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  className?: string;
  as?: "h1" | "h2";
  tone?: "light" | "dark";
}) {
  return (
    <div className={cn("flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="max-w-2xl">
        <As id={id} className={cn("text-3xl font-semibold sm:text-[2.5rem] sm:leading-[1.1]", tone === "dark" && "text-white")}>
          {title}
        </As>
        {lead && <p className={cn("mt-3 text-lg leading-relaxed", tone === "dark" ? "text-white/75" : "text-ink-soft")}>{lead}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Page header for inner pages: title, lead and optional aside (e.g. an arch image or a rating). */
export function PageIntro({ title, lead, children, aside }: { title: ReactNode; lead?: ReactNode; children?: ReactNode; aside?: ReactNode }) {
  return (
    <header className="relative overflow-hidden border-b border-line bg-mist-2">
      <ArchLines className="pointer-events-none absolute -right-24 -top-10 hidden h-[130%] text-peacock/10 md:block" />
      <div className={cn("container-page relative grid gap-10 py-12 sm:py-16", aside && "lg:grid-cols-[1.2fr_0.8fr] lg:items-center")}>
        <div className="max-w-2xl">
          <h1 className="text-4xl font-semibold leading-[1.05] sm:text-5xl">{title}</h1>
          {lead && <p className="mt-4 text-lg leading-relaxed text-ink-soft">{lead}</p>}
          {children && <div className="mt-6">{children}</div>}
        </div>
        {aside}
      </div>
    </header>
  );
}

/** Concentric arches, the brand's line motif. Decorative only. */
export function ArchLines({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 480" fill="none" aria-hidden className={className}>
      {[0, 1, 2, 3, 4].map((i) => {
        const inset = i * 32;
        const w = 400 - inset * 2;
        const r = w / 2;
        return (
          <path
            key={i}
            d={`M${inset} 480 V${r + inset} A${r} ${r} 0 0 1 ${400 - inset} ${r + inset} V480`}
            stroke="currentColor"
            strokeWidth="1.5"
          />
        );
      })}
    </svg>
  );
}

/** The arch mark used in the wordmark. */
export function ArchMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 36" aria-hidden className={className}>
      <path d="M2 36V16C2 8.27 8.27 2 16 2s14 6.27 14 14v20h-7V16.5a7 7 0 1 0-14 0V36H2Z" fill="currentColor" />
      <circle cx="16" cy="17" r="3" className="fill-marigold" />
    </svg>
  );
}
