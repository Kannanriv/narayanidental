import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { PageHeader, StatTile } from "@/components/dashboard/page-header";
import { FilterBar } from "@/components/dashboard/business/filters";
import { DateRangeInputs, FilterForm } from "@/components/dashboard/business/filter-form";
import { sp, type Params } from "@/components/dashboard/business/url";
import { RankedBarChart, RevenueByDayChart, PatientFlowChart, NoShowChart } from "@/components/charts/report-charts";
import { formatValue } from "@/components/charts/format";
import { buttonClass } from "@/components/ui/button";
import { cn, formatPaise } from "@/lib/utils";
import { formatDateStr, istDateStr } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { RANGE_PRESETS, resolveRange, type ResolvedRange } from "@/server/admin/ranges";
import { getReport } from "@/server/admin/reports";

export const metadata: Metadata = { title: "Reports" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("reports");
  const params = await searchParams;
  const range = resolveRange({ preset: sp(params, "range"), from: sp(params, "from"), to: sp(params, "to") }, istDateStr());
  const exportHref = `/admin/reports/export?from=${range.from}&to=${range.to}`;

  return (
    <>
      <PageHeader
        title="Reports"
        description={`${formatDateStr(range.from)} to ${formatDateStr(range.to)} (${range.days} ${range.days === 1 ? "day" : "days"}), India time.`}
        actions={
          <a href={exportHref} className={buttonClass("secondary", "sm")} download>
            <Download className="size-4" aria-hidden />
            Export CSV
          </a>
        }
      />
      <FilterBar>
        <nav aria-label="Date range presets">
          <ul className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-white p-1 shadow-soft">
            {RANGE_PRESETS.filter((p) => p.key !== "custom").map((p) => (
              <li key={p.key}>
                <Link
                  href={`/admin/reports?range=${p.key}`}
                  aria-current={range.preset === p.key ? "page" : undefined}
                  className={cn(
                    "inline-flex rounded-full px-3.5 py-1.5 text-sm whitespace-nowrap",
                    range.preset === p.key ? "bg-ink font-semibold text-white" : "text-ink-soft hover:bg-mist hover:text-ink",
                  )}
                >
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <FilterForm action="/admin/reports">
          <input type="hidden" name="range" value="custom" />
          <span className={cn("text-sm", range.preset === "custom" ? "font-semibold text-ink" : "text-muted")}>Custom</span>
          <DateRangeInputs from={range.from} to={range.to} />
        </FilterForm>
      </FilterBar>

      <Suspense key={`${range.from}:${range.to}`} fallback={<ReportSkeleton />}>
        <ReportBody range={range} />
      </Suspense>
    </>
  );
}

async function ReportBody({ range }: { range: ResolvedRange }) {
  const r = await getReport(range);
  const k = r.kpis;
  const delta = k.collectedPrev > 0 ? (k.collected - k.collectedPrev) / k.collectedPrev : null;
  const unitLabel = "₹, IST";

  return (
    <div className="space-y-6">
      <section aria-label="Key figures" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Collected"
          value={formatPaise(k.collected)}
          hint={
            delta === null ? (
              `${k.receipts} receipts`
            ) : (
              <span className={delta >= 0 ? "text-success" : "text-danger"}>
                {delta >= 0 ? "Up" : "Down"} {formatValue(Math.abs(delta), "percent")} on the previous {range.days} days
              </span>
            )
          }
        />
        <StatTile label="Billed" value={formatPaise(k.billed)} hint={`${k.invoices} invoices, average ${formatPaise(k.avgInvoice)}`} />
        <StatTile label="Outstanding today" value={formatPaise(k.outstanding)} hint={`${k.outstandingCount} unpaid or part-paid invoices`} />
        <StatTile label="Appointments" value={k.appointments.toLocaleString("en-IN")} hint={`${k.completed} completed`} />
        <StatTile label="New patients" value={k.newPatients.toLocaleString("en-IN")} hint="First kept appointment in this period" />
        <StatTile label="Returning patients" value={k.returningPatients.toLocaleString("en-IN")} hint="Seen before this period" />
        <StatTile label="No-show rate" value={formatValue(k.noShowRate, "percent")} hint={`${k.noShows} no-shows`} />
        <StatTile label="Online share" value={formatValue(onlineShare(r.methods), "percent")} hint="Of money received" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <RevenueByDayChart data={r.daily} unitLabel={unitLabel} />
        <RankedBarChart
          title="Revenue by service"
          caption="Billed value before tax on invoices issued in this period. Top 8 services."
          data={r.services}
          kind="inr"
          valueLabel="Billed (₹)"
          countLabel="Lines"
          emptyText="No invoices were issued in this period."
        />
        <RankedBarChart
          title="Revenue by doctor"
          caption="Invoice totals, by the doctor on the linked appointment."
          data={r.doctors}
          kind="inr"
          valueLabel="Billed (₹)"
          countLabel="Invoices"
          emptyText="No invoices were issued in this period."
        />
        <RankedBarChart
          title="Payment methods"
          caption="Money received by method, net of refunds. Use it to check cash against online."
          data={r.methods}
          kind="inr"
          valueLabel="Received (₹)"
          countLabel="Receipts"
          emptyText="No payments were received in this period."
        />
        <RankedBarChart
          title="Appointments by status"
          caption="Every appointment scheduled in this period, by where it stands now."
          data={r.statuses}
          kind="count"
          valueLabel="Appointments"
          emptyText="No appointments were scheduled in this period."
        />
        <PatientFlowChart data={r.flow} unit={r.unit as "day" | "week"} />
        <NoShowChart data={r.noShow} unit={r.unit as "day" | "week"} />
      </div>
    </div>
  );
}

function onlineShare(methods: { label: string; value: number }[]) {
  const total = methods.reduce((s, m) => s + m.value, 0);
  if (!total) return null;
  return (methods.find((m) => m.label.startsWith("Online"))?.value ?? 0) / total;
}

function ReportSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading report" className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-[6.5rem] animate-pulse rounded-[var(--radius-card)] border border-line bg-white" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-80 animate-pulse rounded-[var(--radius-card)] border border-line bg-white lg:col-span-2" />
        <div className="h-72 animate-pulse rounded-[var(--radius-card)] border border-line bg-white" />
        <div className="h-72 animate-pulse rounded-[var(--radius-card)] border border-line bg-white" />
      </div>
    </div>
  );
}
