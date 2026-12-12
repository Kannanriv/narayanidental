"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { calendarHref, type CalendarParams } from "./url";

const segment = "inline-flex h-9 items-center px-3.5 text-sm font-medium transition-colors";

function Segmented({ items, label }: { items: { label: string; href: string; active: boolean }[]; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex overflow-hidden rounded-full bg-white ring-1 ring-line">
      {items.map((i) => (
        <Link
          key={i.label}
          href={i.href}
          aria-current={i.active ? "true" : undefined}
          className={cn(segment, i.active ? "bg-ink text-white" : "text-ink-soft hover:bg-mist-2")}
        >
          {i.label}
        </Link>
      ))}
    </div>
  );
}

const selectCls =
  "h-9 rounded-full border border-line bg-white pl-3.5 pr-8 text-sm text-ink focus:border-peacock focus:outline-none focus:ring-3 focus:ring-peacock/15 appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2214%22 height=%2214%22 fill=%22none%22 stroke=%22%236b8189%22 stroke-width=%222%22><path d=%22m3 5 4 4 4-4%22/></svg>')] bg-[length:14px] bg-[right_0.7rem_center] bg-no-repeat";

export function CalendarToolbar({
  params,
  prevDate,
  nextDate,
  today,
  doctors,
  statuses,
}: {
  params: CalendarParams;
  prevDate: string;
  nextDate: string;
  today: string;
  doctors: { id: string; label: string }[];
  statuses: { value: string; label: string }[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const go = (o: Partial<CalendarParams>) => start(() => router.push(calendarHref(params, { page: 1, ...o })));
  const stepLabel = params.view === "day" ? "day" : "week";

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <Segmented
        label="Calendar view"
        items={(["day", "week", "list"] as const).map((v) => ({
          label: v === "day" ? "Day" : v === "week" ? "Week" : "List",
          href: calendarHref(params, { view: v, page: 1 }),
          active: params.view === v,
        }))}
      />

      <div className="flex items-center gap-1">
        <Link href={calendarHref(params, { date: prevDate, page: 1 })} className="grid size-9 place-items-center rounded-full bg-white ring-1 ring-line hover:bg-mist-2" aria-label={`Previous ${stepLabel}`}>
          <ChevronLeft className="size-4" aria-hidden />
        </Link>
        <Link
          href={calendarHref(params, { date: today, page: 1 })}
          className={cn("inline-flex h-9 items-center rounded-full px-3.5 text-sm font-medium ring-1 ring-line", params.date === today ? "bg-mist text-ink" : "bg-white hover:bg-mist-2")}
        >
          Today
        </Link>
        <Link href={calendarHref(params, { date: nextDate, page: 1 })} className="grid size-9 place-items-center rounded-full bg-white ring-1 ring-line hover:bg-mist-2" aria-label={`Next ${stepLabel}`}>
          <ChevronRight className="size-4" aria-hidden />
        </Link>
        <label className="sr-only" htmlFor="cal-date">
          Go to date
        </label>
        <input
          id="cal-date"
          type="date"
          value={params.date}
          onChange={(e) => e.target.value && go({ date: e.target.value })}
          className="tabular h-9 rounded-full border border-line bg-white px-3 text-sm text-ink focus:border-peacock focus:outline-none focus:ring-3 focus:ring-peacock/15"
        />
      </div>

      {params.view === "day" && (
        <Segmented
          label="Columns"
          items={[
            { label: "By doctor", href: calendarHref(params, { group: "doctor" }), active: params.group === "doctor" },
            { label: "By chair", href: calendarHref(params, { group: "chair" }), active: params.group === "chair" },
          ]}
        />
      )}

      <div className="flex items-center gap-2 sm:ml-auto">
        <label className="sr-only" htmlFor="cal-doctor">
          Doctor
        </label>
        <select id="cal-doctor" className={selectCls} value={params.doctor ?? ""} onChange={(e) => go({ doctor: e.target.value || null })}>
          <option value="">All doctors</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
          <option value="none">Unassigned</option>
        </select>
        <label className="sr-only" htmlFor="cal-status">
          Status
        </label>
        <select id="cal-status" className={selectCls} value={params.status ?? ""} onChange={(e) => go({ status: e.target.value || null })}>
          <option value="">All statuses</option>
          {statuses.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        {pending && <Loader2 className="size-4 animate-spin text-muted" aria-label="Loading" />}
      </div>
    </div>
  );
}
