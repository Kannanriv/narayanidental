import { addDays, istDateStr, isValidDateStr } from "@/lib/time";
import { createAppointmentAction } from "@/server/dashboard/actions";
import { getAppointmentsBetween } from "@/server/dashboard/queries";
import { isAppointmentStatus } from "@/server/dashboard/status";
import { getAppointment } from "@/server/dashboard/queries";
import { ApiError, handler, idFromRedirect, intParam, json, query, readJson, requireApiStaff, runFormAction } from "@/server/mobile/http";
import { apptView } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `?date=YYYY-MM-DD&days=1..7&doctorId=&status=&mine=1` → appointments in IST days, oldest first. */
export const GET = handler(async (req) => {
  const user = await requireApiStaff("appointments");
  const q = query(req);
  const date = q.get("date") ?? istDateStr();
  if (!isValidDateStr(date)) throw new ApiError("BAD_REQUEST", "Use a date like 2026-12-19.");
  const days = intParam(q.get("days"), 1, 1, 7);
  const status = q.get("status");
  const doctorId = q.get("mine") === "1" && user.doctor ? user.doctor.id : q.get("doctorId");
  const rows = await getAppointmentsBetween(date, addDays(date, days), {
    doctorId: doctorId || null,
    status: status && isAppointmentStatus(status) ? status : null,
    includeCancelled: q.get("cancelled") === "1",
  });
  return json({ from: date, days, items: rows.map(apptView) });
});

/**
 * Walk-in or phone booking. Body: `{ patientId | newFirstName+newPhone(+newGender,newAge), serviceId, startAt,
 * doctorId?, chairId?, status: REQUESTED|CONFIRMED|CHECKED_IN, source: WALK_IN|PHONE, reason?, notes? }`.
 */
export const POST = handler(async (req) => {
  await requireApiStaff("appointments");
  const body = await readJson(req);
  const res = await runFormAction(createAppointmentAction, body);
  const id = idFromRedirect(res.redirect, "/admin/appointments/");
  const appt = id ? await getAppointment(id) : null;
  return json({ ok: true, id, appointment: appt ? apptView(appt) : null }, 201);
});
