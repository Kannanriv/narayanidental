"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

/** Re-fetches server data on an interval while the tab is visible. Shows when it last refreshed. */
export function AutoRefresh({ seconds = 20, label = true, className }: { seconds?: number; label?: boolean; className?: string }) {
  const router = useRouter();
  const [stamp, setStamp] = useState<string | null>(null);

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      setStamp(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", second: "2-digit" }).format(new Date()));
    };
    const id = window.setInterval(tick, seconds * 1000);
    const onVis = () => document.visibilityState === "visible" && tick();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [router, seconds]);

  if (!label) return null;
  return (
    <span className={className ?? "inline-flex items-center gap-1.5 text-xs text-muted"} aria-live="off">
      <RefreshCw className="size-3.5" aria-hidden />
      {stamp ? `Updated ${stamp}` : `Refreshes every ${seconds}s`}
    </span>
  );
}
