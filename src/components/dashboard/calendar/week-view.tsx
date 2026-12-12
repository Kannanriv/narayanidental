import Link from "next/link";
import { APPOINTMENT_STATUS } from "@/components/ui/badge";
import { formatDateStr } from "@/lib/time";
import { cn } from "@/lib/utils";
import type { CalItem } from "./items";

const STATUS_DOT: Record<string, string> = {
  REQUESTED: "bg-marigold",
  CONFIRMED: "bg-peacock",
  CHECKED_IN: "bg-sky-500",
  IN_PROGRESS: "bg-warning",
  COMPLETED: "bg-success",
  NO_SHOW: "bg-danger",
  CANCELLED: "bg-line",
};

export function WeekView({ days, today, dayHref }: { days: { date: string; items: CalItem[] }[]; today: string; dayHref: (date: string) => string }) {
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
      <div className="grid min-w-[980px] grid-cols-7 divide-x divide-line">
        {days.map((d) => {
          const isToday = d.date === today;
          const [wd, ...rest] = formatDateStr(d.date).split(" ");
          return (
            <section key={d.date} aria-label={formatDateStr(d.date, true)} className={cn("flex min-h-[26rem] flex-col", isToday && "bg-mist-2/50")}>
              <header className="border-b border-line px-3 py-2.5">
                <Link href={dayHref(d.date)} className="group flex items-baseline justify-between gap-2 rounded-md">
                  <span>
                    <span className={cn("block text-xs", isToday ? "font-semibold text-peacock" : "text-muted")}>{wd.replace(",", "")}</span>
                    <span className="font-display text-lg font-semibold text-ink tabular group-hover:text-peacock">{rest.join(" ")}</span>
                  </span>
                  <span className="text-xs text-muted tabular">{d.items.length || ""}</span>
                </Link>
              </header>
              <ol className="flex-1 space-y-1 p-1.5">
                {d.items.map((it) => (
                  <li key={it.id}>
                    <Link
                      href={`/admin/appointments/${it.id}`}
                      className={cn(
                        "block rounded-md border-l-[3px] bg-white px-2 py-1.5 text-xs ring-1 ring-line/70 hover:bg-mist-2 hover:ring-line",
                        (it.status === "COMPLETED" || it.status === "NO_SHOW") && "opacity-60",
                      )}
                      style={{ borderLeftColor: it.color }}
                    >
                      <span className="flex items-center justify-between gap-1.5">
                        <span className="font-semibold text-ink tabular">{it.timeLabel.split(" – ")[0]}</span>
                        <span className="inline-flex items-center gap-1 text-[0.68rem] text-muted">
                          <span aria-hidden className={cn("size-1.5 rounded-full", STATUS_DOT[it.status])} />
                          {APPOINTMENT_STATUS[it.status]?.label}
                        </span>
                      </span>
                      <span className={cn("mt-0.5 block truncate font-medium text-ink", it.status === "NO_SHOW" && "line-through")}>{it.patient}</span>
                      <span className="block truncate text-muted">{it.service}</span>
                    </Link>
                  </li>
                ))}
                {d.items.length === 0 && <li className="px-2 py-3 text-xs text-muted">No appointments</li>}
              </ol>
            </section>
          );
        })}
      </div>
    </div>
  );
}
