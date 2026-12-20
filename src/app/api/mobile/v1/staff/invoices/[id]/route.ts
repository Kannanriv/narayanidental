import { getInvoiceDetail } from "@/server/admin/billing";
import { ApiError, handler, json, requireApiStaff } from "@/server/mobile/http";
import { invoiceDetail } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handler<{ id: string }>(async (_req, { id }) => {
  await requireApiStaff("billing");
  const inv = await getInvoiceDetail(id);
  if (!inv) throw new ApiError("NOT_FOUND", "Invoice not found.");
  return json(invoiceDetail(inv, { staff: true }));
});
