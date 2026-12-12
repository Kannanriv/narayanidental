"use client";

import { useState, useTransition } from "react";
import { Ban, Check, CheckCheck, DoorOpen, Play, UserX } from "lucide-react";
import type { AppointmentStatus } from "@prisma/client";
import { Checkbox, Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import {
  allocateAppointmentAction,
  getSlotsAction,
  rescheduleAppointmentAction,
  saveAppointmentNotesAction,
  updateAppointmentStatusAction,
  type SlotOption,
} from "@/server/dashboard/actions";
import { STATUS_ACTION_LABEL, STATUS_TRANSITIONS } from "@/server/dashboard/status";
import { ConfirmButton } from "./confirm-button";
import { PendingButton, useFormAction } from "./form-kit";
import { SlotPicker } from "./slot-picker";

const ICON: Partial<Record<AppointmentStatus, React.ReactNode>> = {
  CONFIRMED: <Check className="size-4" aria-hidden />,
  CHECKED_IN: <DoorOpen className="size-4" aria-hidden />,
  IN_PROGRESS: <Play className="size-4" aria-hidden />,
  COMPLETED: <CheckCheck className="size-4" aria-hidden />,
  NO_SHOW: <UserX className="size-4" aria-hidden />,
  CANCELLED: <Ban className="size-4" aria-hidden />,
};

/** Primary next step first; destructive steps behind a confirmation. */
export function StatusActions({ id, status, hasDoctor }: { id: string; status: AppointmentStatus; hasDoctor: boolean }) {
  const { state, onSubmit, pending } = useFormAction(updateAppointmentStatusAction);
  const next = STATUS_TRANSITIONS[status];
  const forward = next.filter((s) => s !== "CANCELLED" && s !== "NO_SHOW");
  const primary = forward[0];

  if (!next.length) return state ? <FormMessage state={state} /> : null;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {forward.map((s) => (
          <form key={s} onSubmit={onSubmit}>
            <input type="hidden" name="appointmentId" value={id} />
            <input type="hidden" name="status" value={s} />
            <PendingButton pending={pending} size="sm" variant={s === primary ? "primary" : "secondary"} disabled={s === "IN_PROGRESS" && !hasDoctor}>
              {ICON[s]}
              {STATUS_ACTION_LABEL[s]}
            </PendingButton>
          </form>
        ))}
        {next.includes("NO_SHOW") && (
          <form onSubmit={onSubmit}>
            <input type="hidden" name="appointmentId" value={id} />
            <input type="hidden" name="status" value="NO_SHOW" />
            <ConfirmButton
              label="No-show"
              icon={ICON.NO_SHOW}
              title="Mark as no-show?"
              body="The slot is released and the visit is counted as missed."
              confirmLabel="Mark no-show"
              variant="ghost"
            />
          </form>
        )}
        {next.includes("CANCELLED") && (
          <form onSubmit={onSubmit}>
            <input type="hidden" name="appointmentId" value={id} />
            <input type="hidden" name="status" value="CANCELLED" />
            <ConfirmButton label="Cancel" icon={ICON.CANCELLED} title="Cancel this appointment?" body="The patient gets an SMS that the appointment is cancelled." confirmLabel="Cancel appointment" variant="ghost">
              <Field label="Reason" htmlFor={`cancel-${id}`} required>
                <Textarea id={`cancel-${id}`} name="cancelReason" rows={2} required maxLength={300} placeholder="e.g. Patient called to cancel" />
              </Field>
            </ConfirmButton>
          </form>
        )}
      </div>
      {status === "CHECKED_IN" && !hasDoctor && <p className="text-xs text-warning">Allocate a doctor to start treatment.</p>}
      <FormMessage state={state} />
    </div>
  );
}

type Opt = { id: string; label: string };

export function AllocateForm({ id, doctorId, chairId, doctors, chairs }: { id: string; doctorId: string | null; chairId: string | null; doctors: Opt[]; chairs: Opt[] }) {
  const { state, onSubmit, pending } = useFormAction(allocateAppointmentAction);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="appointmentId" value={id} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Field label="Doctor" htmlFor="alloc-doctor">
          <Select id="alloc-doctor" name="doctorId" defaultValue={doctorId ?? ""}>
            <option value="">Unassigned</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Chair" htmlFor="alloc-chair">
          <Select id="alloc-chair" name="chairId" defaultValue={chairId ?? ""}>
            <option value="">No chair</option>
            {chairs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <FormMessage state={state} />
      <PendingButton pending={pending} size="sm" variant="secondary" pendingLabel="Saving">
        Save allocation
      </PendingButton>
    </form>
  );
}

export function RescheduleForm({ id, serviceId, doctorId, doctors, today, currentDate }: { id: string; serviceId: string | null; doctorId: string | null; doctors: Opt[]; today: string; currentDate: string }) {
  const { state, onSubmit, pending } = useFormAction(rescheduleAppointmentAction);
  const [date, setDate] = useState(currentDate < today ? today : currentDate);
  const [doctor, setDoctor] = useState(doctorId ?? "");
  const [slots, setSlots] = useState<SlotOption[] | null>(null);
  const [slot, setSlot] = useState<SlotOption | null>(null);
  const [loading, start] = useTransition();
  const names = Object.fromEntries(doctors.map((d) => [d.id, d.label]));

  if (!serviceId) return <p className="text-sm text-muted">Set a treatment on this appointment to reschedule it from here.</p>;

  const load = (d: string, doc: string) => {
    setSlot(null);
    if (!d) return setSlots(null);
    start(async () => setSlots(await getSlotsAction({ serviceId, doctorId: doc || null, dateStr: d })));
  };

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name="appointmentId" value={id} />
      <input type="hidden" name="doctorId" value={slot?.doctorId ?? doctor} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        <Field label="New date" htmlFor="rs-date">
          <Input
            id="rs-date"
            type="date"
            min={today}
            value={date}
            className="tabular"
            onChange={(e) => {
              setDate(e.target.value);
              load(e.target.value, doctor);
            }}
          />
        </Field>
        <Field label="Doctor" htmlFor="rs-doctor">
          <Select
            id="rs-doctor"
            value={doctor}
            onChange={(e) => {
              setDoctor(e.target.value);
              load(date, e.target.value);
            }}
          >
            <option value="">First available</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {slots === null && !loading ? (
        <button type="button" className="text-sm font-medium text-peacock hover:underline" onClick={() => load(date, doctor)}>
          Show free times
        </button>
      ) : (
        <SlotPicker slots={slots} value={slot?.start ?? ""} onChange={setSlot} loading={loading} doctorNames={names} emptyText="" />
      )}
      <Checkbox name="notify" value="on" defaultChecked label="Send the new time to the patient by SMS" />
      <input type="hidden" name="notify" value="off" />
      <FormMessage state={state} />
      <PendingButton pending={pending} size="sm" disabled={!slot} pendingLabel="Moving">
        Move appointment
      </PendingButton>
    </form>
  );
}

export function NotesForm({ id, notes }: { id: string; notes: string | null }) {
  const { state, onSubmit, pending } = useFormAction(saveAppointmentNotesAction);
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <input type="hidden" name="appointmentId" value={id} />
      <label htmlFor="appt-notes" className="sr-only">
        Desk notes
      </label>
      <Textarea id="appt-notes" name="notes" rows={3} defaultValue={notes ?? ""} maxLength={2000} placeholder="Visible to staff only" />
      <div className="flex items-center gap-3">
        <PendingButton pending={pending} size="sm" variant="secondary" pendingLabel="Saving">
          Save notes
        </PendingButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
