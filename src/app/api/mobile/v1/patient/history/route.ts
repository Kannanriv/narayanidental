import { db } from "@/lib/db";
import { handler, json, query, requireOwnApiPatient } from "@/server/mobile/http";
import { fileUrl } from "@/server/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const doctor = { include: { user: { select: { name: true } } } } as const;
const doctorName = (d: { title: string; user: { name: string } } | null) => (d ? `${d.title} ${d.user.name.replace(/^Dr\.?\s+/i, "")}` : null);

/**
 * `?p=` → the patient's treatment history, the same as the web portal shows:
 * visits (never the internal clinical notes or vitals), the tooth chart and treatment plans.
 */
export const GET = handler(async (req) => {
  const { patient } = await requireOwnApiPatient(query(req).get("p"), { registered: true });
  const [visits, teeth, plans] = await Promise.all([
    db.visit.findMany({
      where: { patientId: patient.id, deletedAt: null },
      orderBy: { date: "desc" },
      take: 50,
      include: {
        doctor,
        appointment: { select: { service: { select: { name: true } } } },
        prescriptions: { where: { deletedAt: null }, select: { id: true, code: true } },
        documents: { where: { deletedAt: null, sharedWithPatient: true }, select: { id: true, title: true, fileId: true, type: true } },
        toothRecords: { where: { deletedAt: null }, select: { tooth: true, condition: true, procedure: true } },
      },
    }),
    db.toothRecord.findMany({ where: { patientId: patient.id, deletedAt: null }, select: { tooth: true, condition: true, procedure: true, createdAt: true } }),
    db.treatmentPlan.findMany({
      where: { patientId: patient.id, deletedAt: null, status: { not: "CANCELLED" } },
      orderBy: { createdAt: "desc" },
      include: { items: { orderBy: [{ sitting: "asc" }, { order: "asc" }] }, doctor },
    }),
  ]);
  return json({
    visits: visits.map((v) => ({
      id: v.id,
      date: v.date,
      title: v.appointment?.service?.name ?? v.chiefComplaint ?? "Visit",
      chiefComplaint: v.chiefComplaint,
      diagnosis: v.diagnosis,
      treatmentDone: v.treatmentDone,
      nextVisitNote: v.nextVisitNote,
      followUpDate: v.followUpDate,
      doctor: doctorName(v.doctor),
      teeth: v.toothRecords,
      prescriptions: v.prescriptions,
      documents: v.documents.map((d) => ({ id: d.id, title: d.title, type: d.type, url: fileUrl(d.fileId) })),
    })),
    teeth,
    plans: plans.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      createdAt: p.createdAt,
      doctor: doctorName(p.doctor),
      items: p.items.map((i) => ({ id: i.id, description: i.description, tooth: i.tooth, sitting: i.sitting, cost: i.cost, status: i.status })),
    })),
  });
});
