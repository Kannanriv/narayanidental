import { allocateAppointmentAction } from "@/server/dashboard/actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ doctorId?, chairId? }` → assigns a doctor and/or chair (no double-booking). */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("appointments");
  const body = await readJson(req);
  return json(await runFormAction(allocateAppointmentAction, { appointmentId: id, doctorId: body.doctorId, chairId: body.chairId }));
});
