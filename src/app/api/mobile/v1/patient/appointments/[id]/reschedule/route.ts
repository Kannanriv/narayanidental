import { rescheduleAppointmentAction } from "@/server/portal/actions";
import { handler, json, readJson, requireApiPatient, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ startAt (ISO) }` — must be one of the free slots for the same treatment and doctor. */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiPatient();
  const body = await readJson(req);
  const res = await runFormAction(rescheduleAppointmentAction, { appointmentId: id, startAt: body.startAt });
  return json({ ok: true, message: res.message ?? "Your appointment has been moved. We've sent you the new time." });
});
