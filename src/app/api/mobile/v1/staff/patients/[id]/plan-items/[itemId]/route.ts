import { setPlanItemStatusAction } from "@/server/clinical/actions";
import { handler, json, readJson, requireApiStaff, runPlainAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ status: PENDING|SCHEDULED|DONE|SKIPPED }` — the plan's own status follows its items. */
export const PATCH = handler<{ id: string; itemId: string }>(async (req, { id, itemId }) => {
  await requireApiStaff("clinical");
  const body = await readJson(req);
  return json(await runPlainAction(setPlanItemStatusAction, { patientId: id, itemId, status: body.status }));
});
