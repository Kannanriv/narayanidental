import { recordPaymentAction } from "@/server/admin/billing-actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ method: CASH|UPI|CARD|BANK_TRANSFER, amount (rupees), reference? }` — UPI and bank transfers need a reference. */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("billing");
  const body = await readJson(req);
  return json(await runFormAction(recordPaymentAction.bind(null, id), { method: body.method, amount: body.amount, reference: body.reference }), 201);
});
