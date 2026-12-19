import { createPlanAction } from "@/server/clinical/actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ title, notes?, doctorId?, items: [{ serviceId?, description, tooth?, sitting, costRupees }] }` */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("clinical");
  const body = await readJson(req);
  return json(await runFormAction(createPlanAction, { ...body, items: Array.isArray(body.items) ? body.items : [], patientId: id }), 201);
});
