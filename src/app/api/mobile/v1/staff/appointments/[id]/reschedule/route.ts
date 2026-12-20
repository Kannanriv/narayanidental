import { rescheduleAppointmentAction } from "@/server/dashboard/actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ startAt (ISO), doctorId?, notify? }` → moves the appointment. Clashes come back as 422 with the reason. */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("appointments");
  const body = await readJson(req);
  return json(
    await runFormAction(rescheduleAppointmentAction, {
      appointmentId: id,
      startAt: body.startAt,
      doctorId: body.doctorId,
      notify: body.notify === false ? "off" : undefined,
    }),
  );
});
