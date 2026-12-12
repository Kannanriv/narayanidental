import Link from "next/link";
import { BadgeCheck, CalendarHeart, ScanLine } from "lucide-react";
import { Stars } from "@/components/ui/misc";
import { SiteImage } from "@/components/site/site-image";
import type { ProofItem } from "./proof";

const initials = (name: string) =>
  name
    .replace(/^dr\.?\s*/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

/** One quiet row of proof: the lead specialist, the rating, the years, the technology. */
export function ProofStrip({ items }: { items: ProofItem[] }) {
  if (!items.length) return null;
  return (
    <ul className="grid overflow-hidden rounded-[1.5rem] border border-line/80 bg-white/80 shadow-soft backdrop-blur sm:grid-cols-2 lg:grid-flow-col lg:auto-cols-fr lg:grid-cols-none">
      {items.map((item, i) => (
        <li key={item.kind} className={i > 0 ? "border-t border-line/80 sm:[&:nth-child(2)]:border-t-0 lg:border-l lg:border-t-0" : ""}>
          <div className="flex h-full items-center gap-3.5 px-5 py-4 sm:px-6 sm:py-5">{renderItem(item)}</div>
        </li>
      ))}
    </ul>
  );
}

function renderItem(item: ProofItem) {
  switch (item.kind) {
    case "doctor":
      return (
        <>
          <span className="relative size-12 shrink-0 overflow-hidden rounded-full bg-mist ring-2 ring-white">
            {item.photoUrl ? (
              <SiteImage src={item.photoUrl} alt="" fill sizes="48px" className="object-cover" />
            ) : (
              <span className="grid size-full place-items-center font-display text-sm font-semibold text-peacock">{initials(item.name)}</span>
            )}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate font-display text-[0.98rem] font-semibold text-ink">{item.name}</span>
            <span className="mt-0.5 block truncate text-[0.8rem] text-ink-soft">{item.qualification}</span>
            {item.registrationNo && <span className="mt-0.5 block text-[0.72rem] text-muted tabular">Reg. no. {item.registrationNo}</span>}
          </span>
        </>
      );
    case "rating":
      return (
        <span className="leading-tight">
          <span className="flex items-center gap-2 font-display text-2xl font-semibold text-ink tabular">
            {item.average.toFixed(1)}
            <Stars rating={item.average} size={14} />
          </span>
          <Link href="/reviews" className="mt-0.5 block text-[0.8rem] text-muted underline-offset-4 hover:text-peacock hover:underline">
            from {item.count} patient reviews
          </Link>
        </span>
      );
    case "years":
      return (
        <>
          <CalendarHeart className="size-6 shrink-0 text-lagoon" aria-hidden />
          <span className="leading-tight">
            <span className="block font-display text-2xl font-semibold text-ink tabular">{item.value}</span>
            <span className="mt-0.5 block text-[0.8rem] text-muted">{item.label}</span>
          </span>
        </>
      );
    case "tech":
      return (
        <>
          {/CBCT|3D|scan/i.test(item.text) ? <ScanLine className="size-6 shrink-0 text-lagoon" aria-hidden /> : <BadgeCheck className="size-6 shrink-0 text-lagoon" aria-hidden />}
          <span className="text-[0.92rem] font-semibold leading-snug text-ink">{item.text}</span>
        </>
      );
  }
}
