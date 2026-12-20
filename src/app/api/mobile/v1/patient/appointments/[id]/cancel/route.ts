import { cancelAppointmentAction } from "@/server/portal/actions";
import { handler, json, readJson, requireApiPatient, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ reason?, details? }` → cancels the patient's own appointment (not within 2 hours of the visit). */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiPatient();
  const body = await readJson(req);
  return json(await runFormAction(cancelAppointmentAction, { appointmentId: id, reason: body.reason, details: body.details }));
});
