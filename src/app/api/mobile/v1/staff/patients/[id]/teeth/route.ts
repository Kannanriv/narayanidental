import { addToothRecordAction } from "@/server/clinical/actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ tooth (FDI), condition, procedure?, notes?, visitId? }` → adds a dental chart entry. */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("clinical");
  const body = await readJson(req);
  return json(await runFormAction(addToothRecordAction, { ...body, patientId: id }), 201);
});
