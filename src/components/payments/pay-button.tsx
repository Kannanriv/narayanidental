"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Loader2, Lock } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn, formatPaise } from "@/lib/utils";
import { startPaymentAction } from "@/server/payments/actions";

/**
 * "Pay ₹X securely" — starts a Cashfree checkout for the invoice's balance.
 * The amount shown is for the label only; the server always charges the balance due from the DB.
 */
export function PayButton({ invoiceId, amountPaise, className }: { invoiceId: string; amountPaise: number; className?: string }) {
  const [isPending, startTransition] = useTransition();
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = isPending || redirecting;

  function pay() {
    setError(null);
    startTransition(async () => {
      try {
        const res = await startPaymentAction(invoiceId);
        if ("error" in res) {
          setError(res.error);
          return;
        }
        setRedirecting(true);
        if (res.mode === "mock") {
          window.location.assign(res.redirectUrl);
          return;
        }
        const { load } = await import("@cashfreepayments/cashfree-js");
        const cashfree = await load({ mode: res.environment });
        if (!cashfree) throw new Error("Cashfree failed to load");
        const result = await cashfree.checkout({ paymentSessionId: res.paymentSessionId, redirectTarget: "_self" });
        if (result?.error) {
          setRedirecting(false);
          setError(result.error.message || "The payment page couldn't open. Please try again.");
        }
      } catch {
        setRedirecting(false);
        setError("The payment page couldn't open. Check your connection and try again.");
      }
    });
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <button type="button" onClick={pay} disabled={busy} aria-busy={busy} className={buttonClass("primary", "md", "w-full sm:w-auto")}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Lock className="size-4" aria-hidden />}
        {busy ? "Opening secure checkout…" : `Pay ${formatPaise(amountPaise)} securely`}
      </button>
      {error ? (
        <p role="alert" className="flex items-start gap-1.5 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      ) : (
        <p className="flex items-start gap-1.5 text-xs text-muted">
          <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>Secure checkout by Cashfree. Pay with UPI, card or netbanking.</span>
        </p>
      )}
    </div>
  );
}
