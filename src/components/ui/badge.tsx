import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "peacock" | "success" | "warning" | "danger" | "marigold" | "info";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-mist-2 text-ink-soft ring-line",
  peacock: "bg-peacock/8 text-peacock ring-peacock/20",
  success: "bg-success/8 text-success ring-success/20",
  warning: "bg-warning/8 text-warning ring-warning/25",
  danger: "bg-danger/8 text-danger ring-danger/20",
  marigold: "bg-marigold/15 text-[#7a4d0c] ring-marigold/30",
  info: "bg-sky-50 text-sky-800 ring-sky-200",
};

export function Badge({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset whitespace-nowrap", tones[tone], className)}
      {...props}
    />
  );
}

/** Status → tone mapping shared by portal and dashboard. */
export const APPOINTMENT_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  REQUESTED: { label: "Requested", tone: "marigold" },
  CONFIRMED: { label: "Confirmed", tone: "peacock" },
  CHECKED_IN: { label: "Checked in", tone: "info" },
  IN_PROGRESS: { label: "In chair", tone: "warning" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  NO_SHOW: { label: "No-show", tone: "danger" },
};

export const INVOICE_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  DRAFT: { label: "Draft", tone: "neutral" },
  ISSUED: { label: "Due", tone: "marigold" },
  PARTIALLY_PAID: { label: "Part paid", tone: "warning" },
  PAID: { label: "Paid", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
  REFUNDED: { label: "Refunded", tone: "info" },
};

export function StatusBadge({ map, status }: { map: Record<string, { label: string; tone: BadgeTone }>; status: string }) {
  const s = map[status] ?? { label: status, tone: "neutral" as const };
  return <Badge tone={s.tone}>{s.label}</Badge>;
}
