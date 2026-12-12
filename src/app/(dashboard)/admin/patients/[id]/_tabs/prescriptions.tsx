import Link from "next/link";
import { Pill, Plus, Printer, Trash2 } from "lucide-react";
import { Section } from "@/components/dashboard/clinical/bits";
import { ConfirmButton } from "@/components/dashboard/clinical/confirm-button";
import { PrescriptionForm } from "@/components/dashboard/clinical/prescriptions";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import type { StaffUser } from "@/server/auth/session";
import { deletePrescriptionAction } from "@/server/clinical/actions";
import { doctorLabel } from "@/server/clinical/format";
import { getDoctorsLite, getPrescriptions } from "@/server/clinical/queries";

export async function PrescriptionsTab({ patientId, user, creating, allergy }: { patientId: string; user: StaffUser; creating: boolean; allergy: string | null }) {
  const base = `/admin/patients/${patientId}?tab=prescriptions`;
  const [list, visits, doctors] = await Promise.all([
    getPrescriptions(patientId),
    creating ? db.visit.findMany({ where: { patientId, deletedAt: null }, orderBy: { date: "desc" }, take: 5, select: { id: true, date: true } }) : [],
    creating && !user.doctor ? getDoctorsLite() : null,
  ]);

  return (
    <div className="space-y-5">
      {creating ? (
        <Section title="New prescription">
          <PrescriptionForm
            patientId={patientId}
            visits={visits.map((v) => ({ id: v.id, label: formatDate(v.date) }))}
            doctors={doctors?.map((d) => ({ id: d.id, label: doctorLabel(d) })) ?? null}
            cancelHref={base}
            allergyNote={allergy}
          />
        </Section>
      ) : (
        list.length > 0 && (
          <div className="flex justify-end">
            <LinkButton href={`${base}&new=1`} size="sm" scroll={false}>
              <Plus className="size-4" aria-hidden />
              New prescription
            </LinkButton>
          </div>
        )
      )}

      {list.length === 0 && !creating ? (
        <EmptyState icon={<Pill className="size-7" aria-hidden />} title="No prescriptions" action={<LinkButton href={`${base}&new=1`} size="sm" variant="secondary" scroll={false}>Write a prescription</LinkButton>}>
          Use a quick template for post-RCT, extraction or implant care and adjust before saving.
        </EmptyState>
      ) : (
        list.map((rx) => (
          <article key={rx.id} className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
              <div>
                <h3 className="font-sans text-[0.95rem] font-semibold text-ink tabular">{rx.code}</h3>
                <p className="text-xs text-muted">
                  {formatDate(rx.createdAt)}
                  {rx.doctor ? `, ${doctorLabel(rx.doctor)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1">
                <Link href={`/print/prescription/${rx.id}`} target="_blank" className={buttonClass("secondary", "sm", "h-8")}>
                  <Printer className="size-4" aria-hidden />
                  Print
                </Link>
                <form action={deletePrescriptionAction}>
                  <input type="hidden" name="patientId" value={patientId} />
                  <input type="hidden" name="prescriptionId" value={rx.id} />
                  <ConfirmButton iconOnly label="Delete prescription" icon={<Trash2 className="size-4" aria-hidden />} title={`Delete ${rx.code}?`} body="It will no longer appear in the patient's portal." confirmLabel="Delete prescription" />
                </form>
              </div>
            </header>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted">
                    <th className="px-5 py-2 font-medium">Medicine</th>
                    <th className="px-3 py-2 font-medium">Dosage</th>
                    <th className="px-3 py-2 font-medium">Duration</th>
                    <th className="px-5 py-2 font-medium">Instructions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {rx.items.map((i) => (
                    <tr key={i.id}>
                      <td className="px-5 py-2 font-medium text-ink">{i.medicine}</td>
                      <td className="px-3 py-2 tabular">{i.dosage}</td>
                      <td className="px-3 py-2">{i.duration}</td>
                      <td className="px-5 py-2 text-ink-soft">{i.instructions}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rx.advice && <p className="whitespace-pre-line border-t border-line px-5 py-3 text-sm text-ink-soft">{rx.advice}</p>}
          </article>
        ))
      )}
    </div>
  );
}
