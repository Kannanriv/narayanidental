import { DentalChart } from "@/components/dashboard/clinical/dental-chart";
import { db } from "@/lib/db";
import { formatDate, istDateStr } from "@/lib/time";
import { ageFromDob } from "@/lib/utils";
import { getToothRecords } from "@/server/clinical/queries";

export async function ChartTab({ patientId, dob }: { patientId: string; dob: Date | null }) {
  const [records, visits] = await Promise.all([
    getToothRecords(patientId),
    db.visit.findMany({ where: { patientId, deletedAt: null }, orderBy: { date: "desc" }, take: 10, select: { id: true, date: true, diagnosis: true } }),
  ]);
  const age = ageFromDob(dob);
  const today = istDateStr();
  return (
    <DentalChart
      patientId={patientId}
      defaultDentition={age !== null && age < 6 ? "primary" : "adult"}
      records={records.map((r) => ({
        id: r.id,
        tooth: r.tooth,
        condition: r.condition,
        procedure: r.procedure,
        notes: r.notes,
        createdAt: r.createdAt.toISOString(),
        dateLabel: formatDate(r.visit?.date ?? r.createdAt),
      }))}
      visits={visits
        .filter((v, i) => i < 3 || istDateStr(v.date) === today)
        .map((v) => ({ id: v.id, label: `${formatDate(v.date)}${v.diagnosis ? `, ${v.diagnosis.slice(0, 40)}` : ""}` }))}
    />
  );
}
