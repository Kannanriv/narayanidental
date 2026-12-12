"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requirePatient } from "@/server/auth/session";
import { markPaymentFailed, markPaymentSuccess } from "@/server/billing/service";
import { isCashfreeMock } from "./cashfree";
import { PaymentError, startOnlinePayment, type StartPaymentResult } from "./service";

export type StartPaymentActionResult = StartPaymentResult | { error: string };

/** Patient clicks "Pay ₹X". Ownership + amount are checked server-side. */
export async function startPaymentAction(invoiceId: string): Promise<StartPaymentActionResult> {
  const account = await requirePatient();
  if (typeof invoiceId !== "string" || !invoiceId || invoiceId.length > 64) return { error: "We couldn't find that bill on your account." };
  try {
    return await startOnlinePayment(invoiceId, account);
  } catch (e) {
    if (e instanceof PaymentError) return { error: e.message };
    console.error("startPaymentAction failed", { invoiceId, name: e instanceof Error ? e.name : "unknown" });
    return { error: "Something went wrong while starting the payment. Please try again." };
  }
}

/** Test-mode gateway only: completes a simulated payment. Disabled unless mock mode AND not production. */
export async function completeMockPaymentAction(form: FormData): Promise<void> {
  if (!isCashfreeMock() || process.env.NODE_ENV === "production") throw new Error("Test checkout is not available.");
  const account = await requirePatient();
  const orderId = String(form.get("orderId") ?? "");
  const outcome = String(form.get("outcome") ?? "");
  if (outcome !== "success" && outcome !== "failed") throw new Error("Choose an outcome.");

  const payment = await db.payment.findUnique({ where: { cfOrderId: orderId } });
  if (!payment || !account.patients.some((p) => p.id === payment.patientId)) throw new Error("Payment not found.");

  if (payment.status === "PENDING") {
    if (outcome === "success") await markPaymentSuccess(payment.id, { cfPaymentId: `MOCK${Date.now()}` });
    else await markPaymentFailed(payment.id, "The bank declined this test payment.");
  }
  revalidatePath("/portal/invoices");
  redirect(`/portal/payments/return?order_id=${encodeURIComponent(orderId)}`);
}
