"use client";

import { useOptimistic, useState, useTransition } from "react";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";

/**
 * Instant on/off switch bound to a server action (`action(next)`), with optimistic state.
 * Reverts and shows the error if the server refuses.
 */
export function ToggleSwitch({
  action,
  checked,
  label,
  hideLabel = false,
  size = "md",
}: {
  action: (next: boolean) => Promise<ActionState | void>;
  checked: boolean;
  label: string;
  hideLabel?: boolean;
  size?: "sm" | "md";
}) {
  const [optimistic, setOptimistic] = useOptimistic(checked);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggle = () =>
    start(async () => {
      const next = !optimistic;
      setOptimistic(next);
      setError(null);
      const res = await action(next);
      if (res && res.error) setError(res.error);
    });

  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        role="switch"
        aria-checked={optimistic}
        aria-label={hideLabel ? label : undefined}
        onClick={toggle}
        disabled={pending}
        className="group inline-flex items-center gap-2 text-sm text-ink-soft disabled:opacity-70"
      >
        <span
          className={cn(
            "relative inline-flex shrink-0 items-center rounded-full transition-colors",
            size === "sm" ? "h-5 w-9" : "h-6 w-11",
            optimistic ? "bg-peacock" : "bg-line",
          )}
        >
          <span
            className={cn(
              "inline-block rounded-full bg-white shadow-sm transition-transform",
              size === "sm" ? "size-4" : "size-5",
              optimistic ? (size === "sm" ? "translate-x-[1.125rem]" : "translate-x-[1.375rem]") : "translate-x-0.5",
            )}
          />
        </span>
        {!hideLabel && <span>{label}</span>}
      </button>
      {error && (
        <span role="alert" className="mt-1 text-xs text-danger">
          {error}
        </span>
      )}
    </span>
  );
}
