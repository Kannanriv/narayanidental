import { sendPaymentLinkAction } from "@/server/admin/billing-actions";
import { handler, json, requireApiStaff, runStateAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sends the patient an SMS/WhatsApp link to pay the balance online. */
export const POST = handler<{ id: string }>(async (_req, { id }) => {
  await requireApiStaff("billing");
  return json(await runStateAction(() => sendPaymentLinkAction(id)));
});
