import { saveVisitAction } from "@/server/clinical/actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Record (or with `visitId`, edit) a visit: `{ date?, chiefComplaint, diagnosis, treatmentDone, clinicalNotes,
 * bp, pulse, nextVisitNote, followUpDate, appointmentId?, doctorId? }`. Doctors always record as themselves.
 */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("clinical");
  const body = await readJson(req);
  return json(await runFormAction(saveVisitAction, { ...body, patientId: id }), 201);
});
