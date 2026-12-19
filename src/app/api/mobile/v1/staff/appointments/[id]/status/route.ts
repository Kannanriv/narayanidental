import { updateAppointmentStatusAction } from "@/server/dashboard/actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `{ status, cancelReason? }` → moves the appointment along (confirm, check in, start, complete, cancel, no-show).
 * The same transition rules, notifications and audit as the web queue.
 */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("appointments");
  const body = await readJson(req);
  return json(await runFormAction(updateAppointmentStatusAction, { appointmentId: id, status: body.status, cancelReason: body.cancelReason }));
});
