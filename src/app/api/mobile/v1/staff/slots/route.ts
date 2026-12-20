import { istDateStr, isValidDateStr, minutesToLabel } from "@/lib/time";
import { getAvailableSlots } from "@/server/appointments/service";
import { ApiError, handler, json, query, requireApiStaff } from "@/server/mobile/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `?serviceId&date&doctorId?&walkIn=1` → free slots. Walk-ins may take a slot that started up to ~15 minutes ago. */
export const GET = handler(async (req) => {
  await requireApiStaff("appointments");
  const q = query(req);
  const serviceId = q.get("serviceId");
  const date = q.get("date") ?? istDateStr();
  if (!serviceId || !isValidDateStr(date)) throw new ApiError("BAD_REQUEST", "Choose a treatment and a date.");
  const now = q.get("walkIn") === "1" ? new Date(Date.now() - 45 * 60_000) : new Date();
  const slots = await getAvailableSlots({ serviceId, doctorId: q.get("doctorId") || null, dateStr: date, now });
  return json({ date, items: slots.map((s) => ({ start: s.start.toISOString(), label: minutesToLabel(s.startMin), doctorId: s.doctorId })) });
});
