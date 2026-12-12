import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Building2, CreditCard, FlaskConical, Lock, Smartphone } from "lucide-react";
import { SubmitButton } from "@/components/ui/submit-button";
import { db } from "@/lib/db";
import { formatPaise, fullName } from "@/lib/utils";
import { getPatientAccount } from "@/server/auth/session";
import { isCashfreeMock } from "@/server/payments/cashfree";
import { completeMockPaymentAction } from "@/server/payments/actions";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Test checkout", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ order_id?: string | string[] }> };

const METHODS = [
  { value: "upi", label: "UPI", hint: "Google Pay, PhonePe, Paytm or any UPI app", Icon: Smartphone },
  { value: "card", label: "Card", hint: "Debit or credit card", Icon: CreditCard },
  { value: "netbanking", label: "Netbanking", hint: "All major Indian banks", Icon: Building2 },
] as const;

/** Simulated gateway used when Cashfree keys aren't configured. Never available in production. */
export default async function MockCheckoutPage({ searchParams }: Props) {
  if (!isCashfreeMock() || process.env.NODE_ENV === "production") notFound();

  const raw = (await searchParams).order_id;
  const orderId = typeof raw === "string" ? raw : "";
  if (!orderId) notFound();

  const account = await getPatientAccount();
  if (!account) redirect(`/auth/login?next=${encodeURIComponent(`/pay/mock?order_id=${encodeURIComponent(orderId)}`)}`);

  const payment = await db.payment.findUnique({ where: { cfOrderId: orderId }, include: { invoice: true, patient: true } });
  if (!payment || !account.patients.some((p) => p.id === payment.patientId)) notFound();
  if (payment.status !== "PENDING") redirect(`/portal/payments/return?order_id=${encodeURIComponent(orderId)}`);

  const settings = await getSettings();
  const amount = formatPaise(payment.amount, { decimals: true });

  return (
    <div className="container-page flex justify-center py-10 sm:py-16">
      <div className="w-full max-w-md">
        <div
          role="note"
          className="mb-4 flex items-start gap-3 rounded-[var(--radius-card)] border border-dashed border-warning/50 bg-warning/5 px-4 py-3 text-sm text-warning"
        >
          <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p>
            <strong className="font-semibold">Test mode.</strong> This is a simulated payment page for development. No real money moves and no
            card or UPI details are collected.
          </p>
        </div>

        <form action={completeMockPaymentAction} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-lift">
          <input type="hidden" name="orderId" value={orderId} />

          <header className="border-b border-line bg-mist-2 px-5 py-5">
            <p className="text-sm text-muted">Paying {settings.name}</p>
            <p className="mt-1 font-display text-3xl font-semibold tracking-tight text-ink tabular">{amount}</p>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              <dt className="text-muted">Bill no.</dt>
              <dd className="text-right text-ink">{payment.invoice.number}</dd>
              <dt className="text-muted">Patient</dt>
              <dd className="truncate text-right text-ink">{fullName(payment.patient)}</dd>
            </dl>
          </header>

          <fieldset className="px-5 pt-5">
            <legend className="text-sm font-semibold text-ink">Choose how to pay</legend>
            <div className="mt-3 space-y-2">
              {METHODS.map(({ value, label, hint, Icon }, i) => (
                <label
                  key={value}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-line px-4 py-3 transition-colors hover:bg-mist-2 has-checked:border-peacock has-checked:bg-peacock/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-peacock"
                >
                  <input type="radio" name="method" value={value} defaultChecked={i === 0} className="sr-only" />
                  <Icon className="size-5 shrink-0 text-peacock" aria-hidden />
                  <span className="flex-1">
                    <span className="block text-sm font-semibold text-ink">{label}</span>
                    <span className="block text-xs text-muted">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-3 px-5 pb-5 pt-6">
            <SubmitButton name="outcome" value="success" size="lg" className="w-full" pendingLabel="Processing…">
              Pay {amount}
            </SubmitButton>
            <SubmitButton name="outcome" value="failed" variant="ghost" size="sm" className="w-full text-danger hover:bg-danger/5">
              Simulate a failed payment
            </SubmitButton>
          </div>

          <footer className="flex items-center justify-center gap-1.5 border-t border-line px-5 py-3 text-xs text-muted">
            <Lock className="size-3.5" aria-hidden />
            <span>In live mode this step happens on Cashfree&apos;s secure checkout.</span>
          </footer>
        </form>
      </div>
    </div>
  );
}
