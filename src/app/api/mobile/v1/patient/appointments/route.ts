import { db } from "@/lib/db";
import { ACTIVE_STATUSES } from "@/server/appointments/service";
import { handler, json, query, requireOwnApiPatient } from "@/server/mobile/http";
import { patientApptView } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const include = { service: { select: { name: true } }, doctor: { include: { user: { select: { name: true } } } } } as const;

/** `?p=` → upcoming (soonest first) and past (latest first) appointments. */
export const GET = handler(async (req) => {
  const { patient } = await requireOwnApiPatient(query(req).get("p"), { registered: true });
  const now = new Date();
  const [upcoming, past] = await Promise.all([
    db.appointment.findMany({
      where: { patientId: patient.id, status: { in: ACTIVE_STATUSES }, endAt: { gte: now } },
      orderBy: { startAt: "asc" },
      take: 20,
      include,
    }),
    db.appointment.findMany({
      where: { patientId: patient.id, OR: [{ status: { notIn: ACTIVE_STATUSES } }, { endAt: { lt: now } }] },
      orderBy: { startAt: "desc" },
      take: 30,
      include,
    }),
  ]);
  return json({ upcoming: upcoming.map((a) => patientApptView(a)), past: past.map((a) => ({ ...patientApptView(a), canChange: false })) });
});
