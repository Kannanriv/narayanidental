import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { ageFromDob, fullName } from "@/lib/utils";
import { getSettings } from "@/server/settings";
import { documentViewer } from "../../access";
import { PatientBlock, Sheet } from "../../sheet";

export const metadata: Metadata = { title: "Prescription" };

const GENDER: Record<string, string> = { MALE: "M", FEMALE: "F", OTHER: "Other" };

export default async function PrescriptionPrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rx = await db.prescription.findFirst({
    where: { id, deletedAt: null },
    include: {
      items: { orderBy: { id: "asc" } },
      patient: true,
      doctor: { include: { user: { select: { name: true } } } },
      visit: { select: { date: true, diagnosis: true } },
    },
  });
  if (!rx || rx.patient.deletedAt || !(await documentViewer(rx.patientId, "clinical"))) notFound();

  const settings = await getSettings();
  const p = rx.patient;
  const age = ageFromDob(p.dob);
  const doctorName = rx.doctor ? `${rx.doctor.title} ${rx.doctor.user.name}` : null;

  return (
    <Sheet
      settings={settings}
      docTitle="Prescription"
      docMeta={
        <>
          <p>
            Ref <span className="tabular font-semibold text-ink">{rx.code}</span>
          </p>
          <p>Date {formatDate(rx.createdAt)}</p>
        </>
      }
      footerNote="Take medicines only as prescribed. Call the clinic if you notice swelling, rash, or bleeding that does not stop."
    >
      {doctorName && (
        <div className="mb-4 text-[9.5pt]">
          <p className="font-semibold text-ink">{doctorName}</p>
          <p className="text-ink-soft">
            {rx.doctor?.qualifications}
            {rx.doctor?.specialization ? `, ${rx.doctor.specialization}` : ""}
          </p>
          {rx.doctor?.registrationNo && <p className="text-muted">Reg. no. {rx.doctor.registrationNo}</p>}
        </div>
      )}

      <PatientBlock
        rows={[
          ["Patient", fullName(p)],
          ["Patient ID", p.patientCode],
          ["Age / sex", [age !== null ? `${age} yrs` : null, p.gender ? GENDER[p.gender] : null].filter(Boolean).join(" / ") || "Not recorded"],
          ["Mobile", `+91 ${p.phone}`],
          ...(rx.visit?.diagnosis ? ([["Diagnosis", rx.visit.diagnosis]] as [string, string][]) : []),
        ]}
      />

      <p aria-hidden className="mt-6 font-display text-[22pt] leading-none font-semibold text-peacock italic">
        Rx
      </p>

      {rx.items.length ? (
        <table className="mt-3 w-full border-collapse text-[10pt]">
          <thead>
            <tr className="border-b border-ink/70 text-left text-[9pt] text-muted">
              <th scope="col" className="w-8 py-2 font-medium">#</th>
              <th scope="col" className="py-2 font-medium">Medicine</th>
              <th scope="col" className="w-24 py-2 font-medium">Dosage</th>
              <th scope="col" className="w-24 py-2 font-medium">Duration</th>
              <th scope="col" className="w-[48mm] py-2 font-medium">Instructions</th>
            </tr>
          </thead>
          <tbody>
            {rx.items.map((it, i) => (
              <tr key={it.id} className="border-b border-line align-top">
                <td className="py-2.5 text-muted">{i + 1}</td>
                <td className="py-2.5 pr-3 font-semibold">{it.medicine}</td>
                <td className="tabular py-2.5 tracking-wide">{it.dosage}</td>
                <td className="py-2.5">{it.duration}</td>
                <td className="py-2.5 text-ink-soft">{it.instructions ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-3 text-ink-soft">No medicines prescribed.</p>
      )}
      {rx.items.length > 0 && <p className="mt-2 text-[8.5pt] text-muted">Dosage is morning-afternoon-night. For example, 1-0-1 means one in the morning and one at night.</p>}

      {rx.advice && (
        <section className="mt-6">
          <h2 className="mb-1 font-sans text-[10pt] font-semibold tracking-normal">Advice</h2>
          <p className="text-[10pt] whitespace-pre-line text-ink-soft">{rx.advice}</p>
        </section>
      )}

      <div className="mt-16 flex justify-end">
        <div className="w-60 border-t border-ink/60 pt-1.5 text-center text-[9pt]">
          <p className="font-semibold text-ink">{doctorName ?? "Treating dentist"}</p>
          {rx.doctor?.registrationNo && <p className="text-muted">Reg. no. {rx.doctor.registrationNo}</p>}
        </div>
      </div>
    </Sheet>
  );
}
