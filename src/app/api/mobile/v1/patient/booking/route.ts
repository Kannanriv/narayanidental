import { getAvailabilityAction, getSlotsAction, portalBookAction } from "@/server/appointments/actions";
import { getBookableDoctors, getBookableServices } from "@/server/appointments/service";
import { ApiError, handler, json, query, readJson, requireApiPatient, requireOwnApiPatient } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Booking wizard data. Without params: treatments and doctors.
 * `?serviceId&doctorId?` → 14-day availability strip. `…&date=YYYY-MM-DD` → open slots that day.
 */
export const GET = handler(async (req) => {
  await requireApiPatient();
  const q = query(req);
  const serviceId = q.get("serviceId");
  const doctorId = q.get("doctorId") || null;
  const date = q.get("date");
  if (serviceId && date) return json({ date, slots: await getSlotsAction(serviceId, doctorId, date) });
  if (serviceId) return json({ days: await getAvailabilityAction(serviceId, doctorId) });

  const [services, doctors] = await Promise.all([getBookableServices(), getBookableDoctors()]);
  return json({
    services: services.map((s) => ({
      id: s.id,
      name: s.name,
      tagline: s.tagline,
      durationMins: s.durationMins,
      imageUrl: s.imageUrl,
      icon: s.icon,
      category: s.category?.name ?? null,
    })),
    doctors: doctors.map((d) => ({
      id: d.id,
      name: `${d.title} ${d.user.name.replace(/^Dr\.?\s+/i, "")}`,
      specialization: d.specialization,
      photoUrl: d.photoUrl,
      experienceYears: d.experienceYears,
    })),
  });
});

/** `{ patientId, serviceId, doctorId?, startISO, reason? }` → books a request for the patient or a family member. */
export const POST = handler(async (req) => {
  const body = await readJson(req);
  const { patient } = await requireOwnApiPatient(typeof body.patientId === "string" ? body.patientId : null, { registered: true });
  const res = await portalBookAction({
    patientId: patient.id,
    serviceId: String(body.serviceId ?? ""),
    doctorId: typeof body.doctorId === "string" && body.doctorId ? body.doctorId : null,
    startISO: String(body.startISO ?? ""),
    reason: typeof body.reason === "string" ? body.reason : null,
  });
  if (!res.ok) throw new ApiError(res.slotTaken ? "CONFLICT" : "VALIDATION", res.error, res.field ? { [res.field]: res.error } : undefined);
  return json({ ok: true, booking: res.booking }, 201);
});
