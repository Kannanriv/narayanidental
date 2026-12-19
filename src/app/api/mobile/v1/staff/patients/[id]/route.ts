import { updatePatientAction } from "@/server/clinical/actions";
import { ApiError, handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";
import { staffPatientView } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type P = { id: string };

/** Patient 360: profile, alerts, history, chart, plans, prescriptions, documents and bills (as the role allows). */
export const GET = handler<P>(async (_req, { id }) => {
  const user = await requireApiStaff("patients");
  const view = await staffPatientView(user, id);
  if (!view) throw new ApiError("NOT_FOUND", "This patient record no longer exists.");
  return json(view);
});

/** Edit the profile (same fields and rules as the web form). */
export const PATCH = handler<P>(async (req, { id }) => {
  await requireApiStaff("patients");
  const body = await readJson(req);
  return json(await runFormAction(updatePatientAction, { ...body, patientId: id }));
});
