import { uploadDocumentAction } from "@/server/clinical/actions";
import { ApiError, handler, json, requireApiStaff, runFormAction } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Multipart upload from the phone camera or files: `file`, `type` (XRAY|OPG|REPORT|PHOTO|CONSENT|OTHER),
 * `title`, `sharedWithPatient` ("true"/"false"), `visitId?`. Size and type limits are the web ones.
 */
export const POST = handler<{ id: string }>(async (req, { id }) => {
  await requireApiStaff("patients");
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new ApiError("BAD_REQUEST", "Send the file as multipart/form-data.");
  }
  const file = form.get("file");
  const shared = String(form.get("sharedWithPatient") ?? "");
  return json(
    await runFormAction(
      uploadDocumentAction,
      {
        patientId: id,
        type: form.get("type"),
        title: form.get("title"),
        visitId: form.get("visitId"),
        sharedWithPatient: shared === "true" || shared === "on" || shared === "1",
      },
      { file: file instanceof File ? file : null },
    ),
    201,
  );
});
