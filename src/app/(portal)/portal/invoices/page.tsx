import type { Metadata } from "next";
import type { InvoiceStatus } from "@prisma/client";
import { Download, ReceiptIndianRupee } from "lucide-react";
import { PayButton } from "@/components/payments/pay-button";
import { ScrollIntoView } from "@/components/portal/scroll-into-view";
import { PageHeading, Segmented } from "@/components/portal/ui";
import { INVOICE_STATUS, StatusBadge } from "@/components/ui/badge";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { cn, formatPaise } from "@/lib/utils";
import { balanceDue } from "@/server/billing/calc";
import { getPortalContext, param, withP, type SearchParamsInput } from "@/server/portal/context";
import { OPEN_INVOICE_STATUSES } from "@/server/portal/rules";

export const metadata: Metadata = { title: "Bills" };

const METHOD: Record<string, string> = { CASHFREE: "Online", CASH: "Cash", UPI: "UPI", CARD: "Card", BANK_TRANSFER: "Bank transfer" };
const VISIBLE: InvoiceStatus[] = ["ISSUED", "PARTIALLY_PAID", "PAID", "REFUNDED", "CANCELLED"];
const FILTER_STATUSES: Record<string, InvoiceStatus[]> = { due: [...OPEN_INVOICE_STATUSES], paid: ["PAID", "REFUNDED"], all: VISIBLE };

export default async function InvoicesPage({ searchParams }: { searchParams: SearchParamsInput }) {
  const { patient, searchParams: sp } = await getPortalContext(searchParams);
  const payId = param(sp, "pay");
  const requested = param(sp, "status");
  const base = { patientId: patient.id };

  const [dueCount, paidCount, allCount] = await Promise.all([
    db.invoice.count({ where: { ...base, status: { in: FILTER_STATUSES.due } } }),
    db.invoice.count({ where: { ...base, status: { in: FILTER_STATUSES.paid } } }),
    db.invoice.count({ where: { ...base, status: { in: VISIBLE } } }),
  ]);
  const filter = requested && requested in FILTER_STATUSES ? requested : payId ? "all" : dueCount > 0 ? "due" : "all";

  const invoices = await db.invoice.findMany({
    where: { ...base, status: { in: FILTER_STATUSES[filter] } },
    orderBy: { issuedAt: "desc" },
    take: 50,
    include: {
      items: { orderBy: { id: "asc" } },
      payments: { where: { status: { in: ["SUCCESS", "REFUNDED", "PARTIALLY_REFUNDED"] } }, orderBy: { createdAt: "desc" } },
    },
  });
  const totalDue = (await db.invoice.findMany({ where: { ...base, status: { in: FILTER_STATUSES.due } }, select: { total: true, amountPaid: true } })).reduce(
    (s, i) => s + balanceDue(i),
    0,
  );
  const link = (href: string) => withP(href, patient.id);

  return (
    <div>
      <PageHeading
        title="Bills"
        description={totalDue > 0 ? `${patient.firstName} has ${formatPaise(totalDue)} to pay. You can pay securely online by UPI, card or net banking.` : `Invoices and receipts for ${patient.firstName}.`}
      />

      <Segmented
        label="Filter bills"
        items={[
          { href: link("/portal/invoices?status=due"), label: "To pay", active: filter === "due", count: dueCount },
          { href: link("/portal/invoices?status=paid"), label: "Paid", active: filter === "paid", count: paidCount },
          { href: link("/portal/invoices?status=all"), label: "All", active: filter === "all", count: allCount },
        ]}
      />

      {payId && <ScrollIntoView id={`inv-${payId}`} />}

      {invoices.length === 0 ? (
        <EmptyState icon={<ReceiptIndianRupee className="size-8" />} title={filter === "due" ? "Nothing to pay" : "No bills yet"}>
          {filter === "due" ? "You're all paid up. Receipts for past payments are under Paid." : "Bills from your visits will appear here, with receipts you can download."}
        </EmptyState>
      ) : (
        <ul className="space-y-4">
          {invoices.map((inv) => {
            const due = inv.status === "CANCELLED" ? 0 : balanceDue(inv);
            const highlighted = inv.id === payId;
            return (
              <li key={inv.id} id={`inv-${inv.id}`} className="scroll-mt-32">
                <article
                  className={cn(
                    "overflow-hidden rounded-[1rem] border bg-white shadow-soft",
                    highlighted ? "border-marigold ring-4 ring-marigold/25" : "border-line",
                  )}
                  aria-labelledby={`inv-${inv.id}-title`}
                >
                  <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5">
                    <div>
                      <h2 id={`inv-${inv.id}-title`} className="text-base font-semibold">
                        {inv.isAdvance ? "Booking advance" : `Invoice ${inv.number}`}
                      </h2>
                      <p className="text-sm text-muted">
                        {inv.isAdvance ? `${inv.number}, issued` : "Issued"} {formatDate(inv.issuedAt)}
                        {inv.dueDate && due > 0 ? `, due ${formatDate(inv.dueDate)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusBadge map={INVOICE_STATUS} status={inv.status} />
                      <p className="tabular font-display text-xl font-semibold text-ink">{formatPaise(inv.total)}</p>
                    </div>
                  </header>

                  <div className="px-5 py-4">
                    <table className="w-full text-sm">
                      <caption className="sr-only">Items on invoice {inv.number}</caption>
                      <thead className="sr-only">
                        <tr>
                          <th scope="col">Item</th>
                          <th scope="col">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line/70">
                        {inv.items.map((it) => (
                          <tr key={it.id}>
                            <td className="py-2 pr-4 text-ink-soft">
                              {it.description}
                              {it.quantity > 1 && <span className="text-muted"> x {it.quantity}</span>}
                            </td>
                            <td className="tabular py-2 text-right whitespace-nowrap text-ink">{formatPaise(it.amount)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <dl className="tabular mt-3 ml-auto max-w-xs space-y-1 border-t border-line pt-3 text-sm">
                      {(inv.discount > 0 || inv.tax > 0) && <Line label="Subtotal" value={formatPaise(inv.subtotal)} />}
                      {inv.discount > 0 && <Line label="Discount" value={`- ${formatPaise(inv.discount)}`} />}
                      {inv.tax > 0 && <Line label="GST" value={formatPaise(inv.tax)} />}
                      <Line label="Total" value={formatPaise(inv.total)} strong />
                      {inv.amountPaid > 0 && <Line label="Paid" value={formatPaise(inv.amountPaid)} />}
                      {due > 0 && <Line label="Balance" value={formatPaise(due)} strong />}
                    </dl>

                    {inv.payments.length > 0 && (
                      <div className="mt-4 rounded-xl bg-mist-2 px-4 py-3">
                        <h3 className="mb-1.5 font-sans text-xs font-semibold tracking-normal text-muted">Payments</h3>
                        <ul className="space-y-1 text-sm">
                          {inv.payments.map((p) => (
                            <li key={p.id} className="flex flex-wrap justify-between gap-2">
                              <span className="text-ink-soft">
                                {formatDate(p.paidAt ?? p.createdAt)}, {METHOD[p.method] ?? p.method}
                                <span className="text-muted">, receipt {p.receiptNo}</span>
                                {p.refundedAmount > 0 && <span className="text-muted">, {formatPaise(p.refundedAmount)} refunded</span>}
                              </span>
                              <span className="tabular font-medium text-ink">{formatPaise(p.amount)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <footer className="flex flex-wrap items-center gap-3 border-t border-line bg-mist-2/50 px-5 py-4">
                    {due > 0 && <PayButton invoiceId={inv.id} amountPaise={due} />}
                    <a href={`/print/invoice/${inv.id}`} target="_blank" rel="noopener" className={buttonClass(due > 0 ? "ghost" : "secondary", "sm")}>
                      <Download className="size-4" aria-hidden />
                      {inv.amountPaid > 0 ? "Invoice and receipt" : "Download invoice"}
                    </a>
                  </footer>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-4", strong ? "font-semibold text-ink" : "text-ink-soft")}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
