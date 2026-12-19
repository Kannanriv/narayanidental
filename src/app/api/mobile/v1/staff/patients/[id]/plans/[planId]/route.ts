import { setPlanStatusAction } from "@/server/clinical/actions";
import { handler, json, readJson, requireApiStaff, runPlainAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ status: PROPOSED|ACCEPTED|IN_PROGRESS|COMPLETED|CANCELLED }` */
export const PATCH = handler<{ id: string; planId: string }>(async (req, { id, planId }) => {
  await requireApiStaff("clinical");
  const body = await readJson(req);
  return json(await runPlainAction(setPlanStatusAction, { patientId: id, planId, status: body.status }));
});
