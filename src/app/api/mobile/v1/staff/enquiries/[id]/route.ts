import { convertEnquiryAction, updateEnquiryAction } from "@/server/admin/enquiry-actions";
import { handler, json, readJson, requireApiStaff, runFormAction, runStateAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ status, notes? }` → updates the enquiry. */
export const PATCH = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("enquiries");
  const body = await readJson(req);
  return json(await runFormAction(updateEnquiryAction.bind(null, id), { status: body.status, notes: body.notes ?? "" }));
});

/** Turns the enquiry into a patient record (or links the existing one). */
export const POST = handler<{ id: string }>(async (_req, { id }) => {
  await requireApiStaff("enquiries");
  return json(await runStateAction(() => convertEnquiryAction(id)));
});
