/** Pure helpers for review aggregates (no DB access, unit tested). */

export type RatingBucket = { stars: 1 | 2 | 3 | 4 | 5; count: number; percent: number };
export type RatingSummary = { average: number; count: number; distribution: RatingBucket[] };

/**
 * Build an aggregate from per-rating counts (e.g. a Prisma `groupBy` on `rating`).
 * Ratings outside 1–5 are ignored. Distribution is always 5 → 1 with whole-number percents.
 */
export function ratingSummary(rows: { rating: number; count: number }[]): RatingSummary {
  const counts = new Map<number, number>();
  for (const r of rows) {
    if (!Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5 || r.count <= 0) continue;
    counts.set(r.rating, (counts.get(r.rating) ?? 0) + r.count);
  }
  let count = 0;
  let sum = 0;
  for (const [rating, n] of counts) {
    count += n;
    sum += rating * n;
  }
  const distribution = ([5, 4, 3, 2, 1] as const).map((stars) => {
    const n = counts.get(stars) ?? 0;
    return { stars, count: n, percent: count ? Math.round((n / count) * 100) : 0 };
  });
  return { average: count ? Math.round((sum / count) * 10) / 10 : 0, count, distribution };
}

/** "4.9" style label; empty string when there are no reviews. */
export function formatAverage(summary: Pick<RatingSummary, "average" | "count">) {
  return summary.count ? summary.average.toFixed(1) : "";
}
