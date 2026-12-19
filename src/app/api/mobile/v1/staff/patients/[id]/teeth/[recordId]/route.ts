import { deleteToothRecordAction } from "@/server/clinical/actions";
import { handler, json, requireApiStaff, runPlainAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Removes a chart entry (soft delete, audited). */
export const DELETE = handler<{ id: string; recordId: string }>(async (_req, { id, recordId }) => {
  await requireApiStaff("clinical");
  return json(await runPlainAction(deleteToothRecordAction, { patientId: id, recordId }));
});
