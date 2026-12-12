"use client";

import Link from "next/link";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { saveVisitAction } from "@/server/clinical/actions";
import { PendingButton, useFormAction } from "./form-kit";

export type VisitDefaults = {
  id?: string;
  date?: string;
  chiefComplaint?: string | null;
  diagnosis?: string | null;
  treatmentDone?: string | null;
  clinicalNotes?: string | null;
  bp?: string | null;
  pulse?: string | null;
  nextVisitNote?: string | null;
  followUpDate?: string | null;
  appointmentId?: string | null;
  doctorId?: string | null;
};

export function VisitForm({
  patientId,
  d,
  appointments,
  doctors,
  today,
  cancelHref,
}: {
  patientId: string;
  d: VisitDefaults;
  appointments: { id: string; label: string }[];
  doctors: { id: string; label: string }[] | null;
  today: string;
  cancelHref: string;
}) {
  const { state, onSubmit, pending, fields: f } = useFormAction(saveVisitAction);
  return (
    <form onSubmit={onSubmit} className="space-y-4 px-5 py-5">
      <input type="hidden" name="patientId" value={patientId} />
      {d.id && <input type="hidden" name="visitId" value={d.id} />}
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Visit date" htmlFor="v-date" error={f.date}>
          <Input id="v-date" name="date" type="date" max={today} defaultValue={d.date ?? today} className="tabular" />
        </Field>
        <Field label="Appointment" htmlFor="v-appt" error={f.appointmentId}>
          <Select id="v-appt" name="appointmentId" defaultValue={d.appointmentId ?? ""}>
            <option value="">Not linked</option>
            {appointments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </Select>
        </Field>
        {doctors && (
          <Field label="Doctor" htmlFor="v-doctor">
            <Select id="v-doctor" name="doctorId" defaultValue={d.doctorId ?? ""}>
              <option value="">Not recorded</option>
              {doctors.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Field label="BP (mmHg)" htmlFor="v-bp" error={f.bp}>
          <Input id="v-bp" name="bp" placeholder="120/80" defaultValue={d.bp ?? ""} className="tabular" aria-invalid={!!f.bp} />
        </Field>
        <Field label="Pulse (bpm)" htmlFor="v-pulse" error={f.pulse}>
          <Input id="v-pulse" name="pulse" inputMode="numeric" placeholder="72" defaultValue={d.pulse ?? ""} className="tabular" aria-invalid={!!f.pulse} />
        </Field>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Chief complaint" htmlFor="v-cc">
          <Textarea id="v-cc" name="chiefComplaint" rows={2} defaultValue={d.chiefComplaint ?? ""} placeholder="In the patient's words" />
        </Field>
        <Field label="Diagnosis" htmlFor="v-dx">
          <Textarea id="v-dx" name="diagnosis" rows={2} defaultValue={d.diagnosis ?? ""} placeholder="e.g. Irreversible pulpitis 36" />
        </Field>
        <Field label="Treatment done" htmlFor="v-tx">
          <Textarea id="v-tx" name="treatmentDone" rows={3} defaultValue={d.treatmentDone ?? ""} placeholder="e.g. Access opening, BMP, closed dressing" />
        </Field>
        <Field label="Clinical notes" htmlFor="v-notes">
          <Textarea id="v-notes" name="clinicalNotes" rows={3} defaultValue={d.clinicalNotes ?? ""} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Field label="Next visit" htmlFor="v-next">
          <Input id="v-next" name="nextVisitNote" defaultValue={d.nextVisitNote ?? ""} placeholder="e.g. Obturation, 2nd sitting" />
        </Field>
        <Field label="Follow-up date" htmlFor="v-fu" error={f.followUpDate}>
          <Input id="v-fu" name="followUpDate" type="date" min={today} defaultValue={d.followUpDate ?? ""} className="tabular" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <div className="mr-auto">
          <FormMessage state={state} />
        </div>
        <Link href={cancelHref} scroll={false} className="text-sm font-medium text-muted hover:text-ink">
          Cancel
        </Link>
        <PendingButton pending={pending} pendingLabel="Saving">
          {d.id ? "Save visit" : "Record visit"}
        </PendingButton>
      </div>
    </form>
  );
}
