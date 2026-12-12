"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

/** Re-runs the server page (which re-checks Cashfree) every `intervalMs`, up to `maxTries` times. */
export function PendingRefresh({ intervalMs = 5000, maxTries = 12 }: { intervalMs?: number; maxTries?: number }) {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  const exhausted = tries >= maxTries;

  useEffect(() => {
    if (exhausted) return;
    const t = window.setTimeout(() => {
      setTries((n) => n + 1);
      router.refresh();
    }, intervalMs);
    return () => window.clearTimeout(t);
  }, [tries, exhausted, intervalMs, router]);

  return (
    <p className="text-sm text-muted" aria-live="polite">
      {exhausted
        ? "This is taking longer than usual. Refresh the page in a few minutes, or check your bills. You won't be charged twice."
        : "This page checks again every few seconds. You don't need to pay again."}
    </p>
  );
}
