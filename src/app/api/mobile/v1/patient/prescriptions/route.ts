import { db } from "@/lib/db";
import { handler, json, query, requireOwnApiPatient } from "@/server/mobile/http";
import { rxView } from "@/server/mobile/views";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `?p=` → prescriptions, newest first, with a link to the printable copy. */
export const GET = handler(async (req) => {
  const { patient } = await requireOwnApiPatient(query(req).get("p"), { registered: true });
  const items = await db.prescription.findMany({
    where: { patientId: patient.id, deletedAt: null },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { items: true, doctor: { include: { user: { select: { name: true } } } } },
  });
  return json({ items: items.map(rxView) });
});
