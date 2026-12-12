import type { Metadata } from "next";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { DataTable, PageHeader } from "@/components/dashboard/page-header";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { FilterBar, Pagination } from "@/components/dashboard/business/filters";
import { DateRangeInputs, FilterForm, FilterSelect } from "@/components/dashboard/business/filter-form";
import { PAGE_SIZE, pageOf, sp, type Params } from "@/components/dashboard/business/url";
import { formatPaise } from "@/lib/utils";
import { formatDate, formatTime, istDateStr } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { listPayments, METHOD_LABELS, PAYMENT_STATUS_LABELS } from "@/server/admin/billing";

export const metadata: Metadata = { title: "Payments" };

const TONE: Record<string, BadgeTone> = { PENDING: "marigold", SUCCESS: "success", FAILED: "danger", REFUNDED: "info", PARTIALLY_REFUNDED: "info" };

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("billing");
  const params = await searchParams;
  const today = istDateStr();
  // Default to today's takings, which is what the desk reconciles at closing.
  const hasAny = ["from", "to", "method", "status"].some((k) => k in params);
  const from = hasAny ? sp(params, "from") : today;
  const to = hasAny ? sp(params, "to") : today;
  const method = sp(params, "method");
  const status = sp(params, "status");
  const page = pageOf(params);
  const data = await listPayments({ method, status, from, to, page, pageSize: PAGE_SIZE });
  const rangeLabel = from && to && from === to ? (from === today ? "today" : formatDate(new Date(`${from}T06:30:00Z`))) : from || to ? "in this range" : "all time";

  return (
    <>
      <PageHeader title="Payments" description="Every receipt, desk and online, with refunds. Use the totals to reconcile the cash drawer." />

      <FilterBar>
        <p className="text-sm text-muted">
          Showing payments <span className="font-medium text-ink">{rangeLabel}</span>
        </p>
        <FilterForm action="/admin/payments" clearHref={hasAny ? "/admin/payments" : undefined}>
          <FilterSelect
            name="method"
            label="Method"
            defaultValue={method}
            options={[{ value: "", label: "All methods" }, ...Object.entries(METHOD_LABELS).map(([value, label]) => ({ value, label }))]}
          />
          <FilterSelect
            name="status"
            label="Status"
            defaultValue={status}
            options={[{ value: "", label: "Any status" }, ...Object.entries(PAYMENT_STATUS_LABELS).map(([value, label]) => ({ value, label }))]}
          />
          <DateRangeInputs from={from} to={to} />
        </FilterForm>
      </FilterBar>

      <section aria-labelledby="recon" className="mb-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <div className="rounded-[var(--radius-card)] border border-line bg-ink p-5 text-white shadow-soft">
          <h2 id="recon" className="text-sm font-medium text-white/60">
            Net collected {rangeLabel}
          </h2>
          <p className="tabular mt-1 font-display text-3xl font-semibold text-white">{formatPaise(data.summary.net)}</p>
          <dl className="tabular mt-5 grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-white/55">Cash drawer</dt>
              <dd className="mt-0.5 font-semibold">{formatPaise(data.summary.cash)}</dd>
            </div>
            <div>
              <dt className="text-white/55">All desk</dt>
              <dd className="mt-0.5 font-semibold">{formatPaise(data.summary.offline)}</dd>
            </div>
            <div>
              <dt className="text-white/55">Online</dt>
              <dd className="mt-0.5 font-semibold">{formatPaise(data.summary.online)}</dd>
            </div>
          </dl>
        </div>
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
          <table className="tabular w-full text-sm">
            <caption className="sr-only">Collections by payment method</caption>
            <thead className="bg-mist-2/60 text-left text-xs text-muted">
              <tr>
                <th scope="col" className="px-4 py-2 font-semibold">
                  Method
                </th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">
                  Receipts
                </th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">
                  Received
                </th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">
                  Refunded
                </th>
                <th scope="col" className="px-4 py-2 text-right font-semibold">
                  Net
                </th>
              </tr>
            </thead>
            <tbody>
              {data.reconciliation.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">
                    No money received {rangeLabel}.
                  </td>
                </tr>
              ) : (
                data.reconciliation.map((r) => (
                  <tr key={r.method} className="border-t border-line/70">
                    <th scope="row" className="px-4 py-2.5 text-left font-medium text-ink">
                      {r.label}
                    </th>
                    <td className="px-4 py-2.5 text-right text-ink-soft">{r.count}</td>
                    <td className="px-4 py-2.5 text-right text-ink-soft">{formatPaise(r.gross)}</td>
                    <td className="px-4 py-2.5 text-right text-ink-soft">{r.refunded ? `− ${formatPaise(r.refunded)}` : "–"}</td>
                    <td className="px-4 py-2.5 text-right font-semibold text-ink">{formatPaise(r.net)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {data.items.length === 0 ? (
        <EmptyState icon={<Wallet className="size-8" aria-hidden />} title={`No payments ${rangeLabel}`}>
          Payments recorded at the desk or made online appear here. Widen the date range to see older receipts.
        </EmptyState>
      ) : (
        <>
          <DataTable>
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Receipt</th>
                <th scope="col">Patient</th>
                <th scope="col">Invoice</th>
                <th scope="col">Method</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">
                  Amount
                </th>
                <th scope="col" className="text-right">
                  Refunded
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((p) => {
                const at = p.paidAt ?? p.createdAt;
                return (
                  <tr key={p.id}>
                    <td className="tabular whitespace-nowrap text-ink-soft">
                      {formatDate(at)} <span className="text-muted">{formatTime(at)}</span>
                    </td>
                    <td className="tabular text-ink">{p.receiptNo}</td>
                    <td>
                      <Link href={`/admin/patients/${p.patient.id}`} className="text-ink hover:text-peacock">
                        {p.patientName}
                      </Link>
                    </td>
                    <td>
                      <Link href={`/admin/billing/${p.invoice.id}`} className="tabular text-peacock hover:underline">
                        {p.invoice.number}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap text-ink-soft">
                      {METHOD_LABELS[p.method]}
                      {p.reference && <span className="block max-w-40 truncate text-xs text-muted">{p.reference}</span>}
                    </td>
                    <td>
                      <Badge tone={TONE[p.status] ?? "neutral"}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>
                    </td>
                    <td className="tabular text-right text-ink">{formatPaise(p.amount)}</td>
                    <td className="tabular text-right text-muted">{p.refundedAmount ? formatPaise(p.refundedAmount) : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} base="/admin/payments" params={hrefParams(params, from, to)} />
        </>
      )}
    </>
  );
}

/** Keep the effective (defaulted) dates in pagination links. */
function hrefParams(params: Params, from: string, to: string): Params {
  return { ...params, from, to };
}

