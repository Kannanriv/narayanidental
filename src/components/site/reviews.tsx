import Link from "next/link";
import { BadgeCheck } from "lucide-react";
import { Avatar, Stars } from "@/components/ui/misc";
import { formatMonthYear } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { RatingSummary } from "@/server/site/ratings";
import type { WebsiteReview } from "@/server/site/queries";

export const SOURCE_LABEL: Record<string, string> = {
  PORTAL: "Patient portal",
  GOOGLE: "Google",
  JUSTDIAL: "Justdial",
  PRACTO: "Practo",
  MANUAL: "In clinic",
};

export function ReviewCard({ review, className, clamp = true }: { review: WebsiteReview; className?: string; clamp?: boolean }) {
  return (
    <figure className={cn("flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-white p-6", className)}>
      <div className="flex items-center justify-between gap-3">
        <Stars rating={review.rating} />
        <span className="text-xs font-medium text-muted">via {SOURCE_LABEL[review.source] ?? review.source}</span>
      </div>
      {review.title && <p className="mt-4 font-display text-lg font-semibold leading-snug text-ink">{review.title}</p>}
      <blockquote className={cn("mt-3 flex-1 leading-relaxed text-ink-soft", clamp && "line-clamp-6")}>
        <p>{review.text}</p>
      </blockquote>
      {review.reply && (
        <div className="mt-4 rounded-xl bg-mist-2 px-4 py-3 text-sm">
          <p className="font-semibold text-ink">Reply from the clinic</p>
          <p className="mt-1 text-ink-soft">{review.reply}</p>
        </div>
      )}
      <figcaption className="mt-5 flex items-center gap-3 border-t border-line pt-4">
        <Avatar name={review.authorName} size={40} />
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{review.authorName}</p>
          <p className="truncate text-sm text-muted">
            {review.authorMeta || (review.service ? `${review.service.name} patient` : formatMonthYear(review.createdAt))}
          </p>
        </div>
        {review.verified && (
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-success/8 px-2.5 py-1 text-xs font-semibold text-success">
            <BadgeCheck className="size-3.5" aria-hidden />
            Verified patient
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** Average + 5→1 distribution bars. */
export function RatingBreakdown({ summary, tone = "light", className }: { summary: RatingSummary; tone?: "light" | "dark"; className?: string }) {
  const dark = tone === "dark";
  return (
    <div className={className}>
      <div className="flex items-end gap-4">
        <p className={cn("font-display text-6xl font-semibold leading-none tabular", dark ? "text-white" : "text-ink")}>
          {summary.count ? summary.average.toFixed(1) : "New"}
        </p>
        <div className="pb-1">
          <Stars rating={summary.average} size={18} />
          <p className={cn("mt-1 text-sm", dark ? "text-white/70" : "text-muted")}>
            {summary.count ? `from ${summary.count.toLocaleString("en-IN")} review${summary.count === 1 ? "" : "s"}` : "No reviews yet"}
          </p>
        </div>
      </div>
      <ul className="mt-6 space-y-2" aria-label="Rating distribution">
        {summary.distribution.map((d) => (
          <li key={d.stars} className="grid grid-cols-[3.25rem_1fr_2.5rem] items-center gap-3 text-sm">
            <span className={dark ? "text-white/80" : "text-ink-soft"}>{d.stars} star</span>
            <span className={cn("h-2 overflow-hidden rounded-full", dark ? "bg-white/15" : "bg-mist")} aria-hidden>
              <span className="block h-full rounded-full bg-marigold" style={{ width: `${d.percent}%` }} />
            </span>
            <span className={cn("text-right tabular", dark ? "text-white/70" : "text-muted")}>
              {d.count}
              <span className="sr-only"> reviews</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal scroll-snap row of reviews (keyboard scrollable). */
export function ReviewScroller({ reviews, label = "Featured reviews" }: { reviews: WebsiteReview[]; label?: string }) {
  return (
    <ul
      aria-label={label}
      tabIndex={0}
      className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
    >
      {reviews.map((r) => (
        <li key={r.id} className="w-[85%] shrink-0 snap-start sm:w-[22rem]">
          <ReviewCard review={r} />
        </li>
      ))}
    </ul>
  );
}

export function ReviewCta({ googleReviewUrl }: { googleReviewUrl: string | null }) {
  return (
    <div className="flex flex-wrap gap-3">
      <Link
        href="/portal/review"
        className="inline-flex h-11 items-center rounded-full bg-peacock px-5 font-semibold text-white hover:bg-peacock-600"
      >
        Share your experience
      </Link>
      {googleReviewUrl && (
        <a
          href={googleReviewUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-11 items-center rounded-full bg-white px-5 font-semibold text-ink ring-1 ring-line hover:bg-mist-2"
        >
          Review us on Google
        </a>
      )}
    </div>
  );
}
