import { saveMedicalHistoryAction } from "@/server/clinical/actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ conditions[], allergies, medications, pastDentalHistory, pregnant, smoker, alcohol, bleedingDisorder, consentSigned, consentName }` */
export const PUT = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("patients");
  const body = await readJson(req);
  return json(await runFormAction(saveMedicalHistoryAction, { ...body, patientId: id }));
});
