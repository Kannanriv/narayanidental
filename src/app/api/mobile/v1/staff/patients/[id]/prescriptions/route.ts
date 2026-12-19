import { createPrescriptionAction } from "@/server/clinical/actions";
import { handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ advice?, visitId?, doctorId?, items: [{ medicine, dosage, duration, instructions? }] }` */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("clinical");
  const body = await readJson(req);
  const res = await runFormAction(createPrescriptionAction, { ...body, items: Array.isArray(body.items) ? body.items : [], patientId: id });
  const saved = res.redirect ? new URLSearchParams(res.redirect.split("?")[1] ?? "").get("saved") : null;
  return json({ ok: true, id: saved }, 201);
});
