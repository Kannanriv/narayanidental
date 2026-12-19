import { toggleDocumentShareAction } from "@/server/clinical/actions";
import { handler, json, requireApiStaff, runPlainAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Show or hide the document in the patient's portal and app (toggles). */
export const PATCH = handler<{ id: string; docId: string }>(async (_req, { id, docId }) => {
  await requireApiStaff("patients");
  return json(await runPlainAction(toggleDocumentShareAction, { patientId: id, documentId: docId }));
});
