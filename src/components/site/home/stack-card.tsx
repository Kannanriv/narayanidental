import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const TONES = {
  cream: "bg-cream text-ink",
  white: "bg-white text-ink",
  mist: "bg-cream-2/60 text-ink",
  dark: "bg-ink text-white",
  copper: "bg-marigold text-ink",
} as const;

/**
 * A rounded "card" section that overlaps the one above it, so the page reads as a stack of cards sliding over each
 * other as you scroll. Later cards paint over earlier ones (DOM order); no overflow clipping, so sticky children work.
 */
export function StackCard({ tone = "cream", children, className, first }: { tone?: keyof typeof TONES; children: ReactNode; className?: string; first?: boolean }) {
  return (
    <div
      className={cn(
        "relative rounded-t-[1.75rem] sm:rounded-t-[2.75rem]",
        !first && "-mt-8 shadow-[0_-28px_50px_-32px_rgb(28_39_64/0.45)] sm:-mt-12",
        TONES[tone],
        className,
      )}
    >
      {children}
    </div>
  );
}
