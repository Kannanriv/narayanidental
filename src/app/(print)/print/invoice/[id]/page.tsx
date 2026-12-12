import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { formatPaise, fullName } from "@/lib/utils";
import { balanceDue } from "@/server/billing/calc";
import { getSettings } from "@/server/settings";
import { documentViewer, rupeesInWords } from "../../access";
import { PatientBlock, Sheet } from "../../sheet";

export const metadata: Metadata = { title: "Invoice" };

const METHOD: Record<string, string> = { CASHFREE: "Online (Cashfree)", CASH: "Cash", UPI: "UPI", CARD: "Card", BANK_TRANSFER: "Bank transfer" };
const STATUS: Record<string, string> = { ISSUED: "Unpaid", PARTIALLY_PAID: "Part paid", PAID: "Paid", CANCELLED: "Cancelled", REFUNDED: "Refunded", DRAFT: "Draft" };

export default async function InvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const inv = await db.invoice.findUnique({
    where: { id },
    include: {
      items: { orderBy: { id: "asc" } },
      payments: { where: { status: { in: ["SUCCESS", "REFUNDED", "PARTIALLY_REFUNDED"] } }, orderBy: { createdAt: "asc" } },
      patient: true,
    },
  });
  if (!inv) notFound();
  const viewer = await documentViewer(inv.patientId, "billing");
  // Patients never see drafts; staff can preview them.
  if (!viewer || (viewer === "patient" && inv.status === "DRAFT")) notFound();
  const settings = await getSettings();
  const due = inv.status === "CANCELLED" ? 0 : balanceDue(inv);
  const taxInvoice = inv.tax > 0 && !!settings.gstin;
  const p = inv.patient;

  return (
    <Sheet
      settings={settings}
      docTitle={taxInvoice ? "Tax invoice" : inv.payments.length && due === 0 ? "Invoice and receipt" : "Invoice"}
      docMeta={
        <>
          <p>
            No. <span className="tabular font-semibold text-ink">{inv.number}</span>
          </p>
          <p>Date {formatDate(inv.issuedAt)}</p>
          <p>
            Status <span className="font-semibold text-ink">{STATUS[inv.status] ?? inv.status}</span>
          </p>
        </>
      }
      footerNote="This is a computer-generated document and does not need a signature."
    >
      <PatientBlock
        rows={[
          ["Billed to", fullName(p)],
          ["Patient ID", p.patientCode],
          ["Mobile", `+91 ${p.phone}`],
          ["Address", [p.address, p.city, p.pincode].filter(Boolean).join(", ") || "Not provided"],
        ]}
      />

      <table className="mt-6 w-full border-collapse text-[9.5pt]">
        <thead>
          <tr className="border-b border-ink/70 text-left text-[9pt] text-muted">
            <th scope="col" className="w-8 py-2 font-medium">#</th>
            <th scope="col" className="py-2 font-medium">Description</th>
            <th scope="col" className="w-12 py-2 text-right font-medium">Qty</th>
            <th scope="col" className="w-24 py-2 text-right font-medium">Rate</th>
            {inv.tax > 0 && <th scope="col" className="w-14 py-2 text-right font-medium">GST</th>}
            <th scope="col" className="w-28 py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody className="tabular">
          {inv.items.map((it, i) => (
            <tr key={it.id} className="border-b border-line align-top">
              <td className="py-2 text-muted">{i + 1}</td>
              <td className="py-2 pr-3">{it.description}</td>
              <td className="py-2 text-right">{it.quantity}</td>
              <td className="py-2 text-right">{formatPaise(it.unitPrice, { decimals: true })}</td>
              {inv.tax > 0 && <td className="py-2 text-right">{it.gstPercent}%</td>}
              <td className="py-2 text-right">{formatPaise(it.amount, { decimals: true })}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-between gap-8">
        <p className="max-w-[90mm] pt-1 text-[9pt] text-ink-soft">
          <span className="text-muted">Amount in words: </span>
          {rupeesInWords(inv.total)}
        </p>
        <dl className="tabular w-[70mm] space-y-1 text-[9.5pt]">
          <Total label="Subtotal" value={formatPaise(inv.subtotal, { decimals: true })} />
          {inv.discount > 0 && <Total label="Discount" value={`- ${formatPaise(inv.discount, { decimals: true })}`} />}
          {inv.tax > 0 && <Total label="GST" value={formatPaise(inv.tax, { decimals: true })} />}
          <div className="flex justify-between border-t border-ink/70 pt-1.5 text-[11pt] font-semibold">
            <dt>Total</dt>
            <dd>{formatPaise(inv.total, { decimals: true })}</dd>
          </div>
          {inv.amountPaid > 0 && <Total label="Paid" value={formatPaise(inv.amountPaid, { decimals: true })} />}
          {inv.status !== "CANCELLED" && (
            <div className="flex justify-between font-semibold">
              <dt>Balance due</dt>
              <dd>{formatPaise(due, { decimals: true })}</dd>
            </div>
          )}
        </dl>
      </div>

      {inv.payments.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 font-sans text-[10pt] font-semibold tracking-normal">Payments received</h2>
          <table className="w-full text-[9.5pt]">
            <thead>
              <tr className="border-b border-line text-left text-[9pt] text-muted">
                <th scope="col" className="py-1.5 font-medium">Receipt</th>
                <th scope="col" className="py-1.5 font-medium">Date</th>
                <th scope="col" className="py-1.5 font-medium">Method</th>
                <th scope="col" className="py-1.5 font-medium">Reference</th>
                <th scope="col" className="py-1.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="tabular">
              {inv.payments.map((pay) => (
                <tr key={pay.id} className="border-b border-line/70">
                  <td className="py-1.5">{pay.receiptNo}</td>
                  <td className="py-1.5">{formatDate(pay.paidAt ?? pay.createdAt)}</td>
                  <td className="py-1.5">{METHOD[pay.method] ?? pay.method}</td>
                  <td className="py-1.5 text-muted">{pay.cfPaymentId ?? pay.reference ?? ""}</td>
                  <td className="py-1.5 text-right">
                    {formatPaise(pay.amount, { decimals: true })}
                    {pay.refundedAmount > 0 && <span className="block text-[8.5pt] text-muted">refunded {formatPaise(pay.refundedAmount, { decimals: true })}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {inv.notes && <p className="mt-6 text-[9.5pt] text-ink-soft">Note: {inv.notes}</p>}

      <div className="mt-14 flex justify-end">
        <div className="w-56 border-t border-ink/60 pt-1.5 text-center text-[9pt] text-muted">For {settings.name}</div>
      </div>
    </Sheet>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink-soft">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
