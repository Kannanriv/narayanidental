import { saveAdmissionAction } from "@/server/portal/actions";
import { handler, json, readJson, requireApiPatient, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admission form (same fields and checks as /portal/register). `mode`: `self` (default) completes the account
 * holder, `new` adds a family member (with `relation`), `edit` + `patientId` updates one. Needs `consent: true`.
 */
export const POST = handler(async (req) => {
  await requireApiPatient();
  const body = await readJson(req);
  const res = await runFormAction(saveAdmissionAction, body);
  const p = res.redirect ? new URLSearchParams(res.redirect.split("?")[1] ?? "").get("p") : null;
  return json({ ok: true, patientId: p }, 201);
});
