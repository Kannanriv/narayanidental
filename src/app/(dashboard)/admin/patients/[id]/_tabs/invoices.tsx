import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { DataTable } from "@/components/dashboard/page-header";
import { LinkButton } from "@/components/ui/button";
import { INVOICE_STATUS, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { formatDate } from "@/lib/time";
import { formatPaise } from "@/lib/utils";
import { getInvoices } from "@/server/clinical/queries";

export async function InvoicesTab({ patientId }: { patientId: string }) {
  const invoices = await getInvoices(patientId);
  const newHref = `/admin/billing/new?patientId=${patientId}`;
  if (!invoices.length)
    return (
      <EmptyState icon={<ReceiptText className="size-7" aria-hidden />} title="No invoices" action={<LinkButton href={newHref} size="sm" variant="secondary">Create invoice</LinkButton>}>
        Invoices raised for this patient will be listed here.
      </EmptyState>
    );
  const due = invoices.filter((i) => i.status === "ISSUED" || i.status === "PARTIALLY_PAID").reduce((s, i) => s + Math.max(0, i.total - i.amountPaid), 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Balance due <span className={due ? "font-semibold text-danger tabular" : "font-semibold text-ink tabular"}>{formatPaise(due)}</span>
        </p>
        <LinkButton href={newHref} size="sm">
          Create invoice
        </LinkButton>
      </div>
      <DataTable>
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Date</th>
            <th scope="col" className="text-right">Total</th>
            <th scope="col" className="text-right">Paid</th>
            <th scope="col" className="text-right">Due</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((i) => (
            <tr key={i.id}>
              <td>
                <Link href={`/admin/billing/${i.id}`} className="font-medium text-ink tabular hover:text-peacock">
                  {i.number}
                </Link>
                {i.isAdvance && <span className="ml-2 text-xs text-muted">Booking advance</span>}
              </td>
              <td className="tabular">{formatDate(i.issuedAt)}</td>
              <td className="text-right tabular">{formatPaise(i.total)}</td>
              <td className="text-right tabular">{formatPaise(i.amountPaid)}</td>
              <td className="text-right font-medium tabular">{formatPaise(["ISSUED", "PARTIALLY_PAID"].includes(i.status) ? Math.max(0, i.total - i.amountPaid) : 0)}</td>
              <td>
                <StatusBadge map={INVOICE_STATUS} status={i.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </div>
  );
}
