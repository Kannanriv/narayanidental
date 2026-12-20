import { updateProfileAction } from "@/server/portal/actions";
import { handler, json, readJson, requireApiPatient, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * `{ section: "contact", patientId, email, address, city, pincode, emergencyName, emergencyPhone }`
 * or `{ section: "notifications", smsOptIn, whatsappOptIn }`.
 */
export const PATCH = handler(async (req) => {
  await requireApiPatient();
  const body = await readJson(req);
  return json(await runFormAction(updateProfileAction, body));
});
