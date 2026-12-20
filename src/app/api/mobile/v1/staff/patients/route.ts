import { createPatientAction } from "@/server/clinical/actions";
import { listPatients } from "@/server/clinical/queries";
import { can } from "@/server/auth/permissions";
import { handler, idFromRedirect, intParam, json, query, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";
import { patientLite } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `?q=name|phone|code&page=` → patients with last visit and balance due. */
export const GET = handler(async (req) => {
  const user = await requireApiStaff("patients");
  const q = query(req);
  const page = intParam(q.get("page"), 1, 1, 500);
  const { rows, total } = await listPatients((q.get("q") ?? "").slice(0, 60), page, 25);
  const billing = can(user.role, "billing");
  return json({
    page,
    total,
    items: rows.map((p) => ({ ...patientLite(p), lastVisit: p.lastVisit, balanceDue: billing ? p.balanceDue : null })),
  });
});

/**
 * New patient from the desk. Body uses the web admission fields: firstName, lastName, phone, gender, dob|age,
 * address…, plus medical history (conditions[], allergies, medications, consentSigned, consentName…).
 */
export const POST = handler(async (req) => {
  await requireApiStaff("patients");
  const body = await readJson(req);
  const res = await runFormAction(createPatientAction, body);
  return json({ ok: true, id: idFromRedirect(res.redirect, "/admin/patients/") }, 201);
});
