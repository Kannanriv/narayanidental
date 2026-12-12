import Link from "next/link";
import { ClipboardPlus, Pencil, Trash2 } from "lucide-react";
import { Section } from "@/components/dashboard/clinical/bits";
import { ConfirmButton } from "@/components/dashboard/clinical/confirm-button";
import { VisitForm, type VisitDefaults } from "@/components/dashboard/clinical/visit-form";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { formatDate, formatDateLong, formatDay, istDateStr } from "@/lib/time";
import type { StaffUser } from "@/server/auth/session";
import { deleteVisitAction } from "@/server/clinical/actions";
import { doctorLabel } from "@/server/clinical/format";
import { getDoctorsLite, getPatientAppointments, getVisits } from "@/server/clinical/queries";

const NOTE_ROWS = [
  ["chiefComplaint", "Complaint"],
  ["diagnosis", "Diagnosis"],
  ["treatmentDone", "Treatment"],
  ["clinicalNotes", "Notes"],
] as const;

export async function VisitsTab({ patientId, user, sp }: { patientId: string; user: StaffUser; sp: Record<string, string | undefined> }) {
  const base = `/admin/patients/${patientId}`;
  const [visits, appts, doctors] = await Promise.all([getVisits(patientId), getPatientAppointments(patientId, 30), user.doctor ? null : getDoctorsLite()]);
  const today = istDateStr();

  const editing = sp.edit ? visits.find((v) => v.id === sp.edit) : undefined;
  const linkedAppt = sp.appointmentId ? appts.find((a) => a.id === sp.appointmentId) : undefined;
  const showForm = !!editing || sp.new === "1" || !!linkedAppt;

  const taken = new Set(visits.map((v) => v.appointment?.id).filter(Boolean));
  const apptOptions = appts
    .filter((a) => a.status !== "CANCELLED" && (!taken.has(a.id) || a.id === editing?.appointment?.id))
    .map((a) => ({ id: a.id, label: `${formatDay(a.startAt)}, ${a.service?.name ?? "Consultation"}` }));

  const defaults: VisitDefaults = editing
    ? {
        id: editing.id,
        date: istDateStr(editing.date),
        chiefComplaint: editing.chiefComplaint,
        diagnosis: editing.diagnosis,
        treatmentDone: editing.treatmentDone,
        clinicalNotes: editing.clinicalNotes,
        bp: editing.bp,
        pulse: editing.pulse,
        nextVisitNote: editing.nextVisitNote,
        followUpDate: editing.followUpDate ? istDateStr(editing.followUpDate) : null,
        appointmentId: editing.appointment?.id ?? null,
        doctorId: editing.doctorId,
      }
    : {
        date: linkedAppt ? istDateStr(linkedAppt.startAt) : today,
        appointmentId: linkedAppt?.id ?? null,
        chiefComplaint: linkedAppt?.reason ?? null,
        doctorId: linkedAppt?.doctorId ?? null,
      };

  return (
    <div className="space-y-5">
      {showForm ? (
        <div id="record-visit" className="scroll-mt-6">
          <Section title={editing ? `Edit visit of ${formatDate(editing.date)}` : "Record visit"} description={linkedAppt && !editing ? `For the ${formatDay(linkedAppt.startAt)} appointment` : undefined}>
            <VisitForm patientId={patientId} d={defaults} appointments={apptOptions} doctors={doctors?.map((d) => ({ id: d.id, label: doctorLabel(d) })) ?? null} today={today} cancelHref={`${base}?tab=visits`} />
          </Section>
        </div>
      ) : (
        <div className="flex justify-end">
          <LinkButton href={`${base}?tab=visits&new=1#record-visit`} size="sm" scroll={false}>
            <ClipboardPlus className="size-4" aria-hidden />
            Record visit
          </LinkButton>
        </div>
      )}

      {visits.length === 0 ? (
        !showForm && (
          <EmptyState title="No visits recorded" action={<LinkButton href={`${base}?tab=visits&new=1#record-visit`} size="sm" variant="secondary" scroll={false}>Record the first visit</LinkButton>}>
            Visit notes, vitals and treatment done are kept here as a timeline.
          </EmptyState>
        )
      ) : (
        <ol className="relative space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[0.4rem] before:w-px before:bg-line" aria-label="Visit timeline">
          {visits.map((v) => (
            <li key={v.id} className="relative pl-7">
              <span aria-hidden className="absolute top-5 left-0 size-[0.85rem] rounded-full border-2 border-white bg-peacock ring-1 ring-peacock/30" />
              <article className="rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
                <header className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-5 py-3">
                  <div>
                    <h3 className="font-sans text-[0.95rem] font-semibold text-ink">{formatDateLong(v.date)}</h3>
                    <p className="text-xs text-muted">
                      {v.doctor ? doctorLabel(v.doctor) : "Doctor not recorded"}
                      {v.appointment && (
                        <>
                          {", "}
                          <Link href={`/admin/appointments/${v.appointment.id}`} className="text-peacock hover:underline">
                            {v.appointment.service?.name ?? "appointment"} {v.appointment.code}
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link href={`${base}?tab=visits&edit=${v.id}#record-visit`} scroll={false} className="rounded-lg p-1.5 text-muted hover:bg-mist hover:text-ink" aria-label="Edit visit" title="Edit visit">
                      <Pencil className="size-4" aria-hidden />
                    </Link>
                    <form action={deleteVisitAction}>
                      <input type="hidden" name="patientId" value={patientId} />
                      <input type="hidden" name="visitId" value={v.id} />
                      <ConfirmButton iconOnly label="Delete visit" icon={<Trash2 className="size-4" aria-hidden />} title="Delete this visit?" body="It is removed from the patient's history. The audit log keeps a record." confirmLabel="Delete visit" />
                    </form>
                  </div>
                </header>
                <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-sm md:grid-cols-2">
                  {NOTE_ROWS.filter(([k]) => v[k]).map(([k, label]) => (
                    <div key={k}>
                      <dt className="text-xs font-medium text-muted">{label}</dt>
                      <dd className="mt-0.5 whitespace-pre-line text-ink">{v[k]}</dd>
                    </div>
                  ))}
                </dl>
                {(v.bp || v.pulse || v.nextVisitNote || v.followUpDate || v.toothRecords.length > 0 || v.prescriptions.length > 0) && (
                  <footer className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line px-5 py-2.5 text-xs text-ink-soft">
                    {v.bp && <span className="tabular">BP {v.bp}</span>}
                    {v.pulse && <span className="tabular">Pulse {v.pulse}</span>}
                    {(v.nextVisitNote || v.followUpDate) && (
                      <span>
                        Next: {v.nextVisitNote ?? "follow-up"}
                        {v.followUpDate && <span className="tabular">, {formatDate(v.followUpDate)}</span>}
                      </span>
                    )}
                    {v.toothRecords.length > 0 && (
                      <Link href={`${base}?tab=chart`} className="text-peacock hover:underline">
                        Charted {v.toothRecords.map((t) => `${t.tooth} ${t.condition}`).join(", ")}
                      </Link>
                    )}
                    {v.prescriptions.map((rx) => (
                      <Link key={rx.id} href={`/print/prescription/${rx.id}`} target="_blank" className="text-peacock hover:underline">
                        Prescription {rx.code}
                      </Link>
                    ))}
                  </footer>
                )}
              </article>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
