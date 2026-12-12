"use client";

import { useRef, useState, useTransition } from "react";
import { Search, UserPlus, X } from "lucide-react";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import {
  createAppointmentAction,
  getSlotsAction,
  searchPatientsAction,
  type PatientHit,
  type SlotOption,
} from "@/server/dashboard/actions";
import { PendingButton, useFormAction } from "./form-kit";
import { SlotPicker } from "./slot-picker";

type Opt = { id: string; label: string };

export function NewAppointmentForm({
  services,
  doctors,
  chairs,
  defaultDate,
  today,
  initialPatient,
}: {
  services: (Opt & { duration: number })[];
  doctors: Opt[];
  chairs: Opt[];
  defaultDate: string;
  today: string;
  initialPatient: PatientHit | null;
}) {
  const { state, onSubmit, pending, fields: f } = useFormAction(createAppointmentAction);

  // Patient
  const [patient, setPatient] = useState<PatientHit | null>(initialPatient);
  const [mode, setMode] = useState<"search" | "new">("search");
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<PatientHit[] | null>(null);
  const [searching, startSearch] = useTransition();
  const timer = useRef<number | undefined>(undefined);

  const onSearch = (v: string) => {
    setQ(v);
    window.clearTimeout(timer.current);
    if (v.trim().length < 2) {
      setHits(null);
      return;
    }
    timer.current = window.setTimeout(() => startSearch(async () => setHits(await searchPatientsAction(v))), 250);
  };

  // Booking
  const [source, setSource] = useState<"WALK_IN" | "PHONE">(defaultDate === today ? "WALK_IN" : "PHONE");
  const [serviceId, setServiceId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState(defaultDate);
  const [slots, setSlots] = useState<SlotOption[] | null>(null);
  const [slot, setSlot] = useState<SlotOption | null>(null);
  const [loadingSlots, startSlots] = useTransition();
  const [status, setStatus] = useState(defaultDate === today ? "CHECKED_IN" : "CONFIRMED");

  const load = (next: { serviceId?: string; doctorId?: string; date?: string; source?: "WALK_IN" | "PHONE" }) => {
    const s = { serviceId, doctorId, date, source, ...next };
    setSlot(null);
    if (!s.serviceId || !s.date) {
      setSlots(null);
      return;
    }
    startSlots(async () => setSlots(await getSlotsAction({ serviceId: s.serviceId, doctorId: s.doctorId || null, dateStr: s.date, walkIn: s.source === "WALK_IN" })));
  };

  const doctorNames = Object.fromEntries(doctors.map((d) => [d.id, d.label]));
  const walkInToday = source === "WALK_IN" && date === today;

  return (
    <form onSubmit={onSubmit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-5">
        {/* Patient */}
        <fieldset className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <legend className="sr-only">Patient</legend>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="font-sans text-[0.95rem] font-semibold text-ink">Patient</h2>
            {!patient && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-peacock hover:underline"
                onClick={() => setMode(mode === "new" ? "search" : "new")}
              >
                {mode === "new" ? <Search className="size-4" aria-hidden /> : <UserPlus className="size-4" aria-hidden />}
                {mode === "new" ? "Search existing patients" : "New patient"}
              </button>
            )}
          </div>

          {patient ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-mist-2 px-4 py-3">
              <input type="hidden" name="patientId" value={patient.id} />
              <div className="min-w-0">
                <p className="font-semibold text-ink">{patient.name}</p>
                <p className="text-sm text-muted tabular">
                  {patient.code}, {patient.phone}
                  {patient.meta ? `, ${patient.meta}` : ""}
                </p>
              </div>
              <button type="button" onClick={() => setPatient(null)} className="rounded-full p-2 text-muted hover:bg-white hover:text-ink" aria-label="Change patient">
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ) : mode === "search" ? (
            <div>
              <label htmlFor="pt-search" className="sr-only">
                Search by name, phone or patient code
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
                <Input
                  id="pt-search"
                  value={q}
                  onChange={(e) => onSearch(e.target.value)}
                  placeholder="Name, mobile number or NDC code"
                  className="pl-10"
                  autoComplete="off"
                  aria-describedby="pt-search-status"
                  autoFocus
                />
              </div>
              <p id="pt-search-status" className="sr-only" aria-live="polite">
                {searching ? "Searching" : hits ? `${hits.length} patients found` : ""}
              </p>
              {f.newFirstName && <p className="mt-2 text-sm text-danger">Pick a patient or add a new one.</p>}
              {hits && (
                <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line">
                  {hits.map((h) => (
                    <li key={h.id}>
                      <button type="button" onClick={() => setPatient(h)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-mist-2 focus-visible:bg-mist-2">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{h.name}</span>
                          <span className="block text-xs text-muted tabular">
                            {h.code}
                            {h.meta ? `, ${h.meta}` : ""}
                          </span>
                        </span>
                        <span className="text-sm text-muted tabular">{h.phone}</span>
                      </button>
                    </li>
                  ))}
                  {hits.length === 0 && (
                    <li className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                      <span className="text-muted">No patient matches “{q}”.</span>
                      <button type="button" className="font-medium text-peacock hover:underline" onClick={() => setMode("new")}>
                        Add as new patient
                      </button>
                    </li>
                  )}
                </ul>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="newFirstName" required error={f.newFirstName}>
                <Input id="newFirstName" name="newFirstName" autoComplete="off" aria-invalid={!!f.newFirstName} autoFocus />
              </Field>
              <Field label="Mobile number" htmlFor="newPhone" required error={f.newPhone}>
                <Input id="newPhone" name="newPhone" inputMode="tel" autoComplete="off" aria-invalid={!!f.newPhone} />
              </Field>
              <Field label="Gender" htmlFor="newGender">
                <Select id="newGender" name="newGender" defaultValue="">
                  <option value="">Not recorded</option>
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Other</option>
                </Select>
              </Field>
              <Field label="Age (years)" htmlFor="newAge" error={f.newAge} hint="Full registration can be completed later.">
                <Input id="newAge" name="newAge" type="number" min={0} max={120} inputMode="numeric" aria-invalid={!!f.newAge} />
              </Field>
            </div>
          )}
        </fieldset>

        {/* Booking */}
        <fieldset className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft">
          <legend className="sr-only">Appointment</legend>
          <h2 className="mb-3 font-sans text-[0.95rem] font-semibold text-ink">Appointment</h2>
          <div role="radiogroup" aria-label="Booking source" className="mb-4 inline-flex overflow-hidden rounded-full ring-1 ring-line">
            {(
              [
                ["WALK_IN", "Walk-in"],
                ["PHONE", "Phone booking"],
              ] as const
            ).map(([v, l]) => (
              <label key={v} className={cn("cursor-pointer px-4 py-2 text-sm font-medium has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-peacock", source === v ? "bg-ink text-white" : "bg-white text-ink-soft hover:bg-mist-2")}>
                <input
                  type="radio"
                  name="source"
                  value={v}
                  checked={source === v}
                  className="sr-only"
                  onChange={() => {
                    setSource(v);
                    if (v === "PHONE" && status === "CHECKED_IN") setStatus("CONFIRMED");
                    if (v === "WALK_IN") {
                      setDate(today);
                      load({ source: v, date: today });
                    } else load({ source: v });
                  }}
                />
                {l}
              </label>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Treatment" htmlFor="serviceId" required error={f.serviceId}>
              <Select
                id="serviceId"
                name="serviceId"
                value={serviceId}
                aria-invalid={!!f.serviceId}
                onChange={(e) => {
                  setServiceId(e.target.value);
                  load({ serviceId: e.target.value });
                }}
              >
                <option value="">Choose</option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label} ({s.duration} min)
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Doctor" htmlFor="doctorId">
              <Select
                id="doctorId"
                name="doctorId"
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  load({ doctorId: e.target.value });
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
            <Field label="Date" htmlFor="date" required>
              <Input
                id="date"
                type="date"
                value={date}
                min={today}
                className="tabular"
                disabled={source === "WALK_IN"}
                onChange={(e) => {
                  setDate(e.target.value);
                  load({ date: e.target.value });
                }}
              />
            </Field>
          </div>

          <div className="mt-4">
            <p className="mb-1 text-sm font-medium text-ink" id="slot-label">
              Time<span className="ml-0.5 text-danger" aria-hidden>*</span>
            </p>
            <div aria-labelledby="slot-label">
              <SlotPicker
                slots={slots}
                value={slot?.start ?? ""}
                onChange={setSlot}
                loading={loadingSlots}
                doctorNames={doctorNames}
                emptyText="Choose a treatment to see free times."
              />
            </div>
            {f.startAt && <p className="mt-1.5 text-sm text-danger">{f.startAt}</p>}
            {slot && !doctorId && <p className="mt-2 text-sm text-muted">Will be booked with {doctorNames[slot.doctorId] ?? "the first available doctor"}.</p>}
          </div>
        </fieldset>
      </div>

      {/* Side panel */}
      <div className="space-y-5">
        <div className="space-y-4 rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft lg:sticky lg:top-6">
          <Field label="Chair" htmlFor="chairId">
            <Select id="chairId" name="chairId" defaultValue="">
              <option value="">Allocate later</option>
              {chairs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-ink">Status</legend>
            <div className="space-y-1.5">
              {(
                [
                  ["CHECKED_IN", "Checked in now", "Patient is at the desk; issues a queue token."],
                  ["CONFIRMED", "Confirmed", "Booked and confirmed with the patient."],
                  ["REQUESTED", "Requested", "Needs confirmation later."],
                ] as const
              )
                .filter(([v]) => v !== "CHECKED_IN" || walkInToday)
                .map(([v, l, hint]) => (
                  <label key={v} className={cn("flex cursor-pointer gap-2.5 rounded-xl px-3 py-2 ring-1", status === v ? "bg-mist-2 ring-peacock/40" : "ring-line hover:bg-mist-2/60")}>
                    <input type="radio" name="status" value={v} checked={status === v} onChange={() => setStatus(v)} className="mt-1 accent-peacock" />
                    <span>
                      <span className="block text-sm font-medium text-ink">{l}</span>
                      <span className="block text-xs text-muted">{hint}</span>
                    </span>
                  </label>
                ))}
            </div>
          </fieldset>
          <Field label="Reason for visit" htmlFor="reason">
            <Input id="reason" name="reason" placeholder="e.g. Pain in lower left tooth" maxLength={500} />
          </Field>
          <Field label="Desk notes" htmlFor="notes">
            <Textarea id="notes" name="notes" rows={3} maxLength={2000} />
          </Field>
          <FormMessage state={state} />
          <PendingButton pending={pending} className="w-full" pendingLabel="Booking" disabled={!slot}>
            {status === "CHECKED_IN" ? "Book and check in" : "Book appointment"}
          </PendingButton>
        </div>
      </div>
    </form>
  );
}
