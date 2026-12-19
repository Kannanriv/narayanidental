import { db } from "@/lib/db";
import { handler, json, query, requireOwnApiPatient } from "@/server/mobile/http";
import { fileUrl } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** `?p=` → X-rays, reports and photos the clinic has shared with the patient. */
export const GET = handler(async (req) => {
  const { patient } = await requireOwnApiPatient(query(req).get("p"), { registered: true });
  const docs = await db.document.findMany({
    where: { patientId: patient.id, deletedAt: null, sharedWithPatient: true },
    include: { file: { select: { mimeType: true, size: true } }, visit: { select: { date: true } } },
    orderBy: { createdAt: "desc" },
    take: 60,
  });
  return json({
    items: docs.map((d) => ({
      id: d.id,
      type: d.type,
      title: d.title,
      createdAt: d.createdAt,
      visitDate: d.visit?.date ?? null,
      url: fileUrl(d.fileId),
      mimeType: d.file.mimeType,
      size: d.file.size,
    })),
  });
});
