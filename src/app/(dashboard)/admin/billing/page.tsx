import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ReceiptText } from "lucide-react";
import { PageHeader, DataTable } from "@/components/dashboard/page-header";
import { LinkButton } from "@/components/ui/button";
import { StatusBadge, INVOICE_STATUS } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { FilterBar, FilterTabs, Pagination, TotalsStrip } from "@/components/dashboard/business/filters";
import { DateRangeInputs, FilterForm, SearchBox } from "@/components/dashboard/business/filter-form";
import { PAGE_SIZE, hrefWith, pageOf, sp, type Params } from "@/components/dashboard/business/url";
import { formatPaise } from "@/lib/utils";
import { formatDate, istDateStr } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { INVOICE_TABS, listInvoices, type InvoiceTab } from "@/server/admin/billing";
import { balanceDue } from "@/server/billing/calc";

export const metadata: Metadata = { title: "Invoices" };

export default async function BillingPage({ searchParams }: { searchParams: Promise<Params> }) {
  await requireStaff("billing");
  const params = await searchParams;
  const tab = (INVOICE_TABS.find((t) => t.key === sp(params, "status"))?.key ?? "due") as InvoiceTab;
  const q = sp(params, "q");
  const from = sp(params, "from");
  const to = sp(params, "to");
  const page = pageOf(params);
  const data = await listInvoices({ tab, q, from, to, page, pageSize: PAGE_SIZE });
  const filtered = Boolean(q || from || to);
  const today = istDateStr();

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Bills raised for treatment, with what's been paid and what's still due."
        actions={
          <LinkButton href="/admin/billing/new" size="sm">
            <Plus className="size-4" aria-hidden />
            New invoice
          </LinkButton>
        }
      />

      <FilterBar>
        <FilterTabs base="/admin/billing" params={params} active={tab} tabs={INVOICE_TABS.map((t) => ({ key: t.key, label: t.label, count: data.counts[t.key] }))} />
        <FilterForm action="/admin/billing" clearHref={filtered ? hrefWith("/admin/billing", { status: tab }) : undefined}>
          <input type="hidden" name="status" value={tab} />
          <SearchBox defaultValue={q} placeholder="Invoice no., patient, phone" label="Search invoices" />
          <DateRangeInputs from={from} to={to} />
        </FilterForm>
      </FilterBar>

      <TotalsStrip
        items={[
          { label: "Invoices", value: data.total.toLocaleString("en-IN") },
          { label: "Billed", value: formatPaise(data.totals.billed) },
          { label: "Collected", value: formatPaise(data.totals.collected), tone: "success" },
          { label: "Outstanding", value: formatPaise(data.totals.outstanding), tone: data.totals.outstanding > 0 ? "warning" : "default" },
        ]}
      />

      {data.items.length === 0 ? (
        <EmptyState
          icon={<ReceiptText className="size-8" aria-hidden />}
          title={filtered ? "No invoices match these filters" : tab === "due" ? "Nothing is due right now" : "No invoices here yet"}
          action={
            filtered ? (
              <LinkButton href={hrefWith("/admin/billing", { status: tab })} variant="secondary" size="sm">
                Clear filters
              </LinkButton>
            ) : (
              <LinkButton href="/admin/billing/new" size="sm">
                Create an invoice
              </LinkButton>
            )
          }
        >
          {filtered ? "Try a different search or widen the date range." : "Invoices you create from appointments or treatment plans appear here."}
        </EmptyState>
      ) : (
        <>
          <DataTable>
            <thead>
              <tr>
                <th scope="col">Invoice</th>
                <th scope="col">Patient</th>
                <th scope="col">Issued</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">
                  Total
                </th>
                <th scope="col" className="text-right">
                  Paid
                </th>
                <th scope="col" className="text-right">
                  Balance
                </th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((inv) => {
                const bal = inv.status === "CANCELLED" || inv.status === "REFUNDED" ? 0 : balanceDue(inv);
                const overdue = bal > 0 && inv.dueDate && istDateStr(inv.dueDate) < today;
                return (
                  <tr key={inv.id} className="relative">
                    <td>
                      <Link href={`/admin/billing/${inv.id}`} className="font-medium text-ink after:absolute after:inset-0 hover:text-peacock">
                        {inv.number}
                      </Link>
                      {inv.isAdvance && <span className="ml-2 text-xs text-muted">Advance</span>}
                    </td>
                    <td>
                      <span className="text-ink">{inv.patientName}</span>
                      <span className="ml-2 text-xs text-muted">{inv.patient.patientCode}</span>
                    </td>
                    <td className="tabular whitespace-nowrap text-ink-soft">
                      {formatDate(inv.issuedAt)}
                      {overdue && <span className="ml-2 text-xs font-medium text-danger">Overdue</span>}
                    </td>
                    <td>
                      <StatusBadge map={INVOICE_STATUS} status={inv.status} />
                    </td>
                    <td className="tabular text-right text-ink">{formatPaise(inv.total)}</td>
                    <td className="tabular text-right text-ink-soft">{formatPaise(inv.amountPaid)}</td>
                    <td className={`tabular text-right font-medium ${bal > 0 ? "text-warning" : "text-muted"}`}>{bal > 0 ? formatPaise(bal) : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </DataTable>
          <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} base="/admin/billing" params={params} />
        </>
      )}
    </>
  );
}
