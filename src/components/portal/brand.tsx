import Link from "next/link";
import { cn } from "@/lib/utils";

/** The arch mark — a crown/temple arch with a marigold keystone. */
export function ArchMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 36" aria-hidden className={cn("h-8 w-7", className)}>
      <path d="M2 34V16C2 8.27 8.27 2 16 2s14 6.27 14 14v18H21V17a5 5 0 0 0-10 0v17H2Z" className="fill-peacock" />
      <circle cx="16" cy="8.5" r="2.4" className="fill-marigold" />
    </svg>
  );
}

export function PortalBrand({ href = "/portal", className, tone = "dark" }: { href?: string; className?: string; tone?: "dark" | "light" }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 rounded-lg", className)}>
      <ArchMark />
      <span className="leading-none">
        <span className={cn("block font-display text-[1.05rem] font-semibold tracking-tight", tone === "light" ? "text-white" : "text-ink")}>Narayani Dental</span>
        <span className={cn("mt-0.5 block text-[0.72rem]", tone === "light" ? "text-white/70" : "text-muted")}>Patient portal</span>
      </span>
    </Link>
  );
}
