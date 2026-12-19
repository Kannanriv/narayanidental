import { can } from "@/server/auth/permissions";
import { balanceDue } from "@/server/billing/calc";
import { medicalAlerts } from "@/server/clinical/alerts";
import { saveAppointmentNotesAction } from "@/server/dashboard/actions";
import { getAppointment } from "@/server/dashboard/queries";
import { ApiError, handler, json, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";
import { apptView } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type P = { id: string };

/** One appointment with the patient's safety alerts, its visit and any invoices. */
export const GET = handler<P>(async (_req, { id }) => {
  const user = await requireApiStaff("appointments");
  const a = await getAppointment(id);
  if (!a) throw new ApiError("NOT_FOUND", "This appointment no longer exists.");
  return json({
    ...apptView(a),
    cancelReason: a.cancelReason,
    completedAt: a.completedAt,
    alerts: medicalAlerts(a.patient.medicalHistory),
    visitId: a.visit && !a.visit.deletedAt ? a.visit.id : null,
    invoices: can(user.role, "billing")
      ? a.invoices.map((i) => ({ id: i.id, number: i.number, status: i.status, total: i.total, due: balanceDue(i) }))
      : [],
  });
});

/** `{ notes }` → saves the desk notes on the appointment. */
export const PATCH = handler<P>(async (req, { id }) => {
  await requireApiStaff("appointments");
  const body = await readJson(req);
  return json(await runFormAction(saveAppointmentNotesAction, { appointmentId: id, notes: body.notes ?? "" }));
});
