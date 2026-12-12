import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Ban, Printer, Send, Undo2, Wallet } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Badge, StatusBadge, INVOICE_STATUS, type BadgeTone } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form";
import { Dialog } from "@/components/dashboard/business/dialog";
import { ConfirmAction } from "@/components/dashboard/business/confirm-action";
import { ActionForm, FormActions, FormField, FormSubmit } from "@/components/dashboard/business/action-form";
import { MoneyInput } from "@/components/dashboard/business/inputs";
import { cn, formatPaise, fullName, maskPhone } from "@/lib/utils";
import { formatDate, formatDateTime } from "@/lib/time";
import { requireStaff } from "@/server/auth/session";
import { can } from "@/server/auth/permissions";
import { getInvoiceDetail, METHOD_LABELS, PAYMENT_STATUS_LABELS, MANUAL_METHODS } from "@/server/admin/billing";
import { cancelInvoiceAction, recordPaymentAction, refundPaymentAction, sendPaymentLinkAction } from "@/server/admin/billing-actions";
import { paiseToRupeeInput } from "@/server/admin/money";
import { balanceDue } from "@/server/billing/calc";

export const metadata: Metadata = { title: "Invoice" };

const PAYMENT_TONE: Record<string, BadgeTone> = { PENDING: "marigold", SUCCESS: "success", FAILED: "danger", REFUNDED: "info", PARTIALLY_REFUNDED: "info" };

export default async function InvoicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const user = await requireStaff("billing");
  const { id } = await params;
  const { created } = await searchParams;
  const inv = await getInvoiceDetail(id);
  if (!inv) notFound();

  const closed = inv.status === "CANCELLED" || inv.status === "REFUNDED";
  const due = closed ? 0 : balanceDue(inv);
  const canRefund = can(user.role, "refunds");
  const hasSettled = inv.amountPaid > 0 || inv.payments.some((p) => p.status === "SUCCESS" || p.status === "PARTIALLY_REFUNDED");
  const refunded = inv.payments.reduce((s, p) => s + p.refundedAmount, 0);

  return (
    <>
      <PageHeader
        back={{ href: "/admin/billing", label: "Invoices" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {inv.number}
            <StatusBadge map={INVOICE_STATUS} status={inv.status} />
          </span>
        }
        description={
          <>
            Issued {formatDate(inv.issuedAt)}
            {inv.dueDate && <>, due {formatDate(inv.dueDate)}</>}
            {inv.appointment && <>. Appointment {inv.appointment.code}</>}
          </>
        }
        actions={
          <>
            {due > 0 && (
              <Dialog triggerLabel="Record payment" triggerVariant="primary" triggerIcon={<Wallet className="size-4" aria-hidden />} title="Record payment" description={`Balance due ${formatPaise(due, { decimals: true })}`} size="sm">
                <ActionForm action={recordPaymentAction.bind(null, inv.id)} className="space-y-4">
                  <FormField name="amount" label="Amount received" required>
                    <MoneyInput name="amount" defaultValue={paiseToRupeeInput(due)} required />
                  </FormField>
                  <FormField name="method" label="Method" required>
                    <Select name="method" defaultValue="CASH">
                      {MANUAL_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {METHOD_LABELS[m]}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                  <FormField name="reference" label="Reference" hint="UPI ref, last 4 digits of card, or bank UTR. Required for UPI and bank transfers.">
                    <Input name="reference" maxLength={120} autoComplete="off" />
                  </FormField>
                  <FormActions>
                    <FormSubmit pendingLabel="Recording…">Record payment</FormSubmit>
                  </FormActions>
                </ActionForm>
              </Dialog>
            )}
            {due > 0 && (
              <ConfirmAction
                action={sendPaymentLinkAction.bind(null, inv.id)}
                label="Send payment link"
                icon={<Send className="size-4" aria-hidden />}
                title="Send a payment link?"
                body={`${inv.patient.firstName} gets an SMS${inv.patient.account?.whatsappOptIn === false ? "" : " and WhatsApp"} on ${maskPhone(inv.patient.phone)} to pay ${formatPaise(due)} online.`}
                confirmLabel="Send link"
                confirmVariant="primary"
              />
            )}
            <LinkButton href={`/print/invoice/${inv.id}`} target="_blank" variant="secondary" size="sm">
              <Printer className="size-4" aria-hidden />
              Print
            </LinkButton>
            {!closed && !hasSettled && (
              <ConfirmAction
                action={cancelInvoiceAction.bind(null, inv.id)}
                label="Cancel invoice"
                icon={<Ban className="size-4" aria-hidden />}
                variant="ghost"
                size="sm"
                title={`Cancel ${inv.number}?`}
                body="The invoice stays on record as cancelled and can no longer be paid. This can't be undone."
                confirmLabel="Cancel invoice"
              />
            )}
          </>
        }
      />

      {created && (
        <p role="status" className="mb-5 rounded-xl border border-success/20 bg-success/5 px-4 py-3 text-sm text-success">
          Invoice created. Record a payment now, or send the patient a link to pay online.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Items</CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="tabular w-full min-w-[560px] text-sm">
                <thead className="bg-mist-2/60 text-left text-xs text-muted">
                  <tr>
                    <th scope="col" className="px-5 py-2 font-semibold">
                      Description
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Qty
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      Unit price
                    </th>
                    <th scope="col" className="px-3 py-2 text-right font-semibold">
                      GST
                    </th>
                    <th scope="col" className="px-5 py-2 text-right font-semibold">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {inv.items.map((it) => (
                    <tr key={it.id} className="border-b border-line/70 last:border-0">
                      <td className="px-5 py-3 text-ink">{it.description}</td>
                      <td className="px-3 py-3 text-right">{it.quantity}</td>
                      <td className="px-3 py-3 text-right">{formatPaise(it.unitPrice, { decimals: it.unitPrice % 100 !== 0 })}</td>
                      <td className="px-3 py-3 text-right text-muted">{it.gstPercent}%</td>
                      <td className="px-5 py-3 text-right text-ink">{formatPaise(it.amount, { decimals: it.amount % 100 !== 0 })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="tabular ml-auto max-w-xs space-y-1.5 border-t border-line px-5 py-4 text-sm">
              <Row label="Subtotal" value={formatPaise(inv.subtotal, { decimals: true })} />
              {inv.discount > 0 && <Row label="Discount" value={`− ${formatPaise(inv.discount, { decimals: true })}`} />}
              <Row label="GST" value={formatPaise(inv.tax, { decimals: true })} />
              <div className="flex items-baseline justify-between border-t border-line pt-2">
                <dt className="font-semibold text-ink">Total</dt>
                <dd className="font-display text-xl font-semibold text-ink">{formatPaise(inv.total, { decimals: true })}</dd>
              </div>
            </dl>
            {inv.notes && <p className="border-t border-line px-5 py-4 text-sm whitespace-pre-line text-ink-soft">{inv.notes}</p>}
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payments</CardTitle>
            </CardHeader>
            {inv.payments.length === 0 ? (
              <CardBody>
                <p className="text-sm text-muted">No payments yet. Record a desk payment or send an online link.</p>
              </CardBody>
            ) : (
              <ul className="divide-y divide-line/70">
                {inv.payments.map((p) => {
                  const refundable = p.amount - p.refundedAmount;
                  const canRefundThis = canRefund && (p.status === "SUCCESS" || p.status === "PARTIALLY_REFUNDED") && refundable > 0;
                  return (
                    <li key={p.id} className="px-5 py-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="flex flex-wrap items-center gap-2 font-medium text-ink">
                            <span className="tabular">{formatPaise(p.amount, { decimals: p.amount % 100 !== 0 })}</span>
                            <Badge tone={PAYMENT_TONE[p.status] ?? "neutral"}>{PAYMENT_STATUS_LABELS[p.status]}</Badge>
                          </p>
                          <p className="mt-0.5 text-sm text-muted">
                            {METHOD_LABELS[p.method]}, receipt <span className="tabular">{p.receiptNo}</span>
                            {p.reference && <>, ref {p.reference}</>}
                          </p>
                          <p className="tabular text-xs text-muted">{formatDateTime(p.paidAt ?? p.createdAt)}</p>
                          {p.failureReason && <p className="mt-1 text-xs text-danger">{p.failureReason}</p>}
                        </div>
                        {canRefundThis && (
                          <Dialog
                            triggerLabel="Refund"
                            triggerIcon={<Undo2 className="size-4" aria-hidden />}
                            title={`Refund ${p.receiptNo}`}
                            description={`Up to ${formatPaise(refundable, { decimals: true })} can be refunded.${p.method === "CASHFREE" ? " Online payments are refunded to the patient's original method." : " Hand the cash back at the desk."}`}
                            size="sm"
                          >
                            <ActionForm action={refundPaymentAction.bind(null, p.id)} className="space-y-4">
                              <FormField name="amount" label="Refund amount" required>
                                <MoneyInput name="amount" defaultValue={paiseToRupeeInput(refundable)} required />
                              </FormField>
                              <FormField name="reason" label="Reason" required hint="Recorded in the audit log.">
                                <Input name="reason" maxLength={300} required placeholder="e.g. Treatment not carried out" />
                              </FormField>
                              <FormActions>
                                <FormSubmit variant="danger" pendingLabel="Refunding…">
                                  Refund payment
                                </FormSubmit>
                              </FormActions>
                            </ActionForm>
                          </Dialog>
                        )}
                      </div>
                      {p.refunds.length > 0 && (
                        <ul className="mt-3 space-y-1 rounded-lg bg-mist-2 px-3 py-2 text-sm">
                          {p.refunds.map((r) => (
                            <li key={r.id} className="flex flex-wrap justify-between gap-2">
                              <span className="text-ink-soft">
                                Refunded <span className="tabular">{formatPaise(r.amount, { decimals: r.amount % 100 !== 0 })}</span>
                                {r.reason && <span className="text-muted">: {r.reason}</span>}
                                {r.status !== "SUCCESS" && <span className="ml-1 text-warning">({r.status.toLowerCase()})</span>}
                              </span>
                              <span className="tabular text-xs text-muted">{formatDateTime(r.createdAt)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <CardBody>
              <p className="text-sm text-muted">{closed ? "Closed" : due > 0 ? "Balance due" : "Settled"}</p>
              <p className={cn("tabular mt-1 font-display text-3xl font-semibold", due > 0 ? "text-ink" : "text-success")}>{formatPaise(due, { decimals: due % 100 !== 0 })}</p>
              <dl className="tabular mt-4 space-y-1.5 text-sm">
                <Row label="Total" value={formatPaise(inv.total, { decimals: true })} />
                <Row label="Paid" value={formatPaise(inv.amountPaid, { decimals: true })} />
                {refunded > 0 && <Row label="Refunded" value={formatPaise(refunded, { decimals: true })} />}
              </dl>
            </CardBody>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Patient</CardTitle>
            </CardHeader>
            <CardBody className="text-sm">
              <Link href={`/admin/patients/${inv.patient.id}`} className="font-medium text-ink hover:text-peacock">
                {fullName(inv.patient)}
              </Link>
              <p className="tabular text-muted">{inv.patient.patientCode}</p>
              <p className="tabular mt-2">
                <a href={`tel:+91${inv.patient.phone}`} className="text-peacock hover:underline">
                  +91 {inv.patient.phone}
                </a>
              </p>
              {inv.patient.email && <p className="text-ink-soft">{inv.patient.email}</p>}
            </CardBody>
          </Card>
        </aside>
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink">{value}</dd>
    </div>
  );
}
