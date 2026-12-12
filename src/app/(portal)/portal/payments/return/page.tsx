import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Check, Clock, Download, X } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { PayButton } from "@/components/payments/pay-button";
import { PendingRefresh } from "@/components/payments/pending-refresh";
import { formatPaise } from "@/lib/utils";
import { formatDateTime } from "@/lib/time";
import { requirePatient } from "@/server/auth/session";
import { confirmOrder, type ConfirmResult } from "@/server/payments/service";
import { withP } from "@/server/portal/context";

export const metadata: Metadata = { title: "Payment status", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ order_id?: string | string[] }> };

export default async function PaymentReturnPage({ searchParams }: Props) {
  const account = await requirePatient();
  const raw = (await searchParams).order_id;
  const orderId = typeof raw === "string" ? raw : "";

  let result: ConfirmResult | null = null;
  let checkFailed = false;
  try {
    result = orderId ? await confirmOrder(orderId) : null;
  } catch {
    // Cashfree unreachable: treat as "still confirming" and keep polling; never assume success.
    checkFailed = true;
  }

  if (!checkFailed && (!result || !account.patients.some((p) => p.id === result.payment.patientId))) {
    return (
      <Shell tone="neutral" icon={<X className="size-7" aria-hidden />} title="We couldn't find this payment">
        <p>The link may be incomplete, or the payment belongs to a different account. Your bills show every payment made.</p>
        <Actions>
          <LinkButton href="/portal/invoices">Back to bills</LinkButton>
        </Actions>
      </Shell>
    );
  }

  // Payments can be for a family member: open their bills, not the account holder's (p is re-validated server-side).
  const billsHref = withP("/portal/invoices", result?.payment.patientId);

  if (checkFailed || result?.status === "PENDING") {
    return (
      <Shell tone="pending" icon={<Clock className="size-7" aria-hidden />} title="We're confirming your payment">
        <p>
          Your bank is still telling us how the payment went. This usually takes under a minute.
          {result ? ` Amount: ${formatPaise(result.payment.amount)} for bill ${result.invoice.number}.` : ""}
        </p>
        <PendingRefresh />
        <Actions>
          <LinkButton href={billsHref} variant="secondary">
            Back to bills
          </LinkButton>
        </Actions>
      </Shell>
    );
  }

  if (!result) return null;
  const { payment, invoice } = result;

  if (result.status === "SUCCESS") {
    return (
      <Shell tone="success" icon={<Check className="size-7" aria-hidden />} title="Payment received">
        <p>Thank you. A receipt has been sent to your phone.</p>
        <dl className="mt-6 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white text-left text-sm">
          <Row label="Amount paid">
            <span className="tabular text-base font-semibold text-ink">{formatPaise(payment.amount)}</span>
          </Row>
          <Row label="Receipt no.">{payment.receiptNo}</Row>
          <Row label="Bill no.">{invoice.number}</Row>
          <Row label="Paid on">{formatDateTime(payment.paidAt ?? payment.updatedAt)}</Row>
        </dl>
        <Actions>
          <LinkButton href={`/print/invoice/${invoice.id}`} variant="primary">
            <Download className="size-4" aria-hidden />
            Download receipt
          </LinkButton>
          <LinkButton href={billsHref} variant="secondary">
            Back to bills
          </LinkButton>
        </Actions>
      </Shell>
    );
  }

  const due = Math.max(0, invoice.total - invoice.amountPaid);
  return (
    <Shell tone="failed" icon={<X className="size-7" aria-hidden />} title="Your payment didn't go through">
      <p>{result.reason || "The payment was not completed."} No money was taken. If your bank shows a debit, it is reversed automatically within 5–7 working days.</p>
      {due > 0 && invoice.status !== "CANCELLED" ? (
        <div className="mt-6 flex flex-col items-center gap-3">
          <PayButton invoiceId={invoice.id} amountPaise={due} className="items-center text-center" />
        </div>
      ) : null}
      <Actions>
        <LinkButton href={billsHref} variant="ghost">
          Back to bills
        </LinkButton>
      </Actions>
    </Shell>
  );
}

const TONES = {
  success: "bg-success text-white",
  pending: "bg-marigold/20 text-[#7a4d0c]",
  failed: "bg-danger/10 text-danger",
  neutral: "bg-mist text-peacock",
} as const;

function Shell({ tone, icon, title, children }: { tone: keyof typeof TONES; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-lg px-1 py-8 text-center sm:py-14" aria-labelledby="payment-status-title">
      {/* The clinic's arch motif, holding the status mark */}
      <div className={`mx-auto grid h-20 w-16 place-items-center rounded-[var(--radius-arch)] ${TONES[tone]}`} aria-hidden>
        {icon}
      </div>
      <h1 id="payment-status-title" className="mt-6 text-2xl font-semibold sm:text-3xl">
        {title}
      </h1>
      <div className="mt-3 space-y-3 text-[0.95rem] leading-relaxed text-ink-soft">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-4 py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}

function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse justify-center gap-3 pt-5 sm:flex-row">{children}</div>;
}
