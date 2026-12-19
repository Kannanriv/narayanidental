import { submitReviewAction } from "@/server/portal/actions";
import { handler, json, readJson, requireApiPatient, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `{ patientId, rating 1-5, title?, text, serviceId? }` → a review that the clinic approves before it goes live. */
export const POST = handler(async (req) => {
  await requireApiPatient();
  const body = await readJson(req);
  return json(await runFormAction(submitReviewAction, { ...body, rating: body.rating }), 201);
});
