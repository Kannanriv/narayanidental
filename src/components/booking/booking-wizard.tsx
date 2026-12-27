"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { CalendarDays, Check, ChevronLeft, Clock3, KeyRound, Loader2, Phone, Stethoscope, UserRound, UsersRound } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/form";
import { Avatar } from "@/components/ui/misc";
import {
  getAvailabilityAction,
  getSlotsAction,
  guestBookAction,
  portalBookAction,
  sendBookingOtpAction,
  type BookingConfirmation,
  type DayAvailability,
  type SlotOption,
} from "@/server/appointments/actions";
import { cn, normalizePhone } from "@/lib/utils";
import { BookingConfirmed } from "./booking-confirmed";
import { CodeDialog } from "./code-dialog";
import { NeedPicker } from "./need-picker";
import { buildNeeds, type NeedKey } from "./needs";
import { TimePicker } from "./time-picker";
import { dateParts, type WizardClinic, type WizardDoctor, type WizardPatient, type WizardService } from "./types";

type Step = 1 | 2 | 3 | 4;

const FIELD_KEYS = new Set(["name", "phone", "code", "reason", "patientId"]);

const STEPS: { n: Step; label: string }[] = [
  { n: 1, label: "Need" },
  { n: 2, label: "Doctor" },
  { n: 3, label: "Time" },
  { n: 4, label: "Details" },
];

/** Card-style radio: the native input stays in the tab order (arrow keys move between options). */
const optionClass =
  "relative flex cursor-pointer items-center gap-3.5 rounded-2xl border border-line bg-white px-4 py-3 transition-colors hover:border-peacock/40 has-[:checked]:border-peacock has-[:checked]:bg-peacock/[0.04] has-[:checked]:ring-1 has-[:checked]:ring-peacock has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-peacock";

export function BookingWizard({
  mode,
  services,
  doctors,
  patients = [],
  clinic,
  initialServiceId,
  initialDoctorId,
}: {
  mode: "guest" | "portal";
  services: WizardService[];
  doctors: WizardDoctor[];
  patients?: WizardPatient[];
  clinic: WizardClinic;
  initialServiceId?: string | null;
  initialDoctorId?: string | null;
}) {
  const presetService = services.find((s) => s.id === initialServiceId) ?? null;
  const presetDoctor = doctors.find((d) => d.id === initialDoctorId) ?? null;

  const [step, setStep] = useState<Step>(presetService ? 2 : 1);
  const [serviceId, setServiceId] = useState<string | null>(presetService?.id ?? null);
  const [doctorId, setDoctorId] = useState<string | null>(presetDoctor?.id ?? null);
  const needs = useMemo(() => buildNeeds(services), [services]);
  const [needKey, setNeedKey] = useState<NeedKey | null>(null);
  const autoReason = useRef<string | null>(null);

  const [days, setDays] = useState<DayAvailability[] | null>(null);
  const [dateStr, setDateStr] = useState<string | null>(null);
  const [slots, setSlots] = useState<SlotOption[] | null>(null);
  const [slot, setSlot] = useState<SlotOption | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");
  const [patientId, setPatientId] = useState<string | null>(patients.length === 1 ? patients[0].id : null);
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [otpVia, setOtpVia] = useState<"SMS" | "WHATSAPP">("SMS");
  const [code, setCode] = useState("");
  const [codeOpen, setCodeOpen] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [verifiedPhone, setVerifiedPhone] = useState<string | null>(null);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [booking, setBooking] = useState<BookingConfirmation | null>(null);
  const [loadingDays, startDays] = useTransition();
  const [loadingSlots, startSlots] = useTransition();
  const [submitting, startSubmit] = useTransition();

  const headingRef = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(false);
  const ids = useId();

  const service = services.find((s) => s.id === serviceId) ?? null;
  const doctor = doctors.find((d) => d.id === doctorId) ?? null;

  // Move focus to the new step's heading so keyboard and screen-reader users land in the right place.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [step, booking]);

  // Resend countdown.
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  function loadSlots(forDate: string, svc = serviceId, doc = doctorId) {
    if (!svc) return;
    setSlot(null);
    setSlots(null);
    startSlots(async () => {
      setSlots(await getSlotsAction(svc, doc, forDate));
    });
  }

  function loadAvailability(svc = serviceId, doc = doctorId, keepDate?: string | null) {
    if (!svc) return;
    setDays(null);
    setSlots(null);
    setSlot(null);
    startDays(async () => {
      const strip = await getAvailabilityAction(svc, doc);
      setDays(strip);
      const pick = (keepDate && strip.find((d) => d.dateStr === keepDate && d.count > 0)) || strip.find((d) => d.count > 0);
      setDateStr(pick?.dateStr ?? null);
      if (pick) {
        setSlots(null);
        setSlots(await getSlotsAction(svc, doc, pick.dateStr));
      }
    });
  }

  function goTo(next: Step) {
    setErrors({});
    setNotice(null);
    if (next === 3 && (days === null || step < 3)) loadAvailability();
    setStep(next);
  }

  function chooseService(id: string) {
    setServiceId(id);
    setDays(null);
    setSlot(null);
  }

  /** From the need tiles. A need's note ("Tooth pain") fills an empty reason and is removed again if the need changes. */
  function pickService(id: string, advance: boolean, needReason?: string) {
    chooseService(id);
    setReason((r) => {
      const untouched = !r.trim() || r === autoReason.current;
      if (!untouched) return r;
      autoReason.current = needReason ?? null;
      return needReason ?? "";
    });
    if (advance) goTo(2);
  }

  function chooseDoctor(id: string | null) {
    setDoctorId(id);
    setDays(null);
    setSlot(null);
  }

  // ───────── Guest OTP + booking ─────────

  function validateGuest() {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = "Enter your full name";
    if (!normalizePhone(phone)) e.phone = "Enter a valid 10-digit mobile number";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function sendCode() {
    if (!validateGuest()) return;
    setNotice(null);
    startSubmit(async () => {
      const res = await sendBookingOtpAction(phone);
      if (!res.ok) {
        setErrors({ phone: res.error });
        return;
      }
      setOtpSentTo(res.phone);
      setDevCode(res.devCode ?? null);
      setOtpVia(res.channel);
      setCode("");
      setResendIn(30);
      setCodeOpen(true);
    });
  }

  function changeNumber() {
    setCodeOpen(false);
    setOtpSentTo(null);
    setDevCode(null);
    setCode("");
    setErrors({});
  }

  function handleResult(res: Awaited<ReturnType<typeof guestBookAction>>) {
    if (res.ok) {
      setCodeOpen(false);
      setBooking(res.booking);
      return;
    }
    if (res.slotTaken) {
      setCodeOpen(false);
      // Someone else took the slot: go back to times with fresh availability.
      setNotice(res.error);
      setStep(3);
      if (dateStr) loadAvailability(serviceId, doctorId, dateStr);
      return;
    }
    if (res.field === "code") setCode("");
    setErrors({ [res.field && FIELD_KEYS.has(res.field) ? res.field : "form"]: res.error });
  }

  /** `typed` is the code straight from the dialog (state may not have caught up when the 6th digit auto-submits). */
  function confirmGuest(typed: string = code) {
    if (!service || !slot || !validateGuest()) return;
    const normalized = normalizePhone(phone)!;
    const alreadyVerified = verifiedPhone === normalized;
    if (!alreadyVerified && !/^\d{6}$/.test(typed.trim())) {
      setErrors({ code: "Enter the 6-digit code we sent you" });
      return;
    }
    setErrors({});
    startSubmit(async () => {
      const res = await guestBookAction({
        serviceId: service.id,
        doctorId,
        startISO: slot.startISO,
        name,
        phone,
        code: alreadyVerified ? undefined : typed.trim(),
        reason,
      });
      // Once the code is accepted the browser is signed in, so a retry after a slot clash needs no new code.
      if (res.ok || res.slotTaken) setVerifiedPhone(normalized);
      handleResult(res);
    });
  }

  function confirmPortal() {
    if (!service || !slot) return;
    if (!patientId) {
      setErrors({ patientId: "Choose who the appointment is for" });
      return;
    }
    startSubmit(async () => {
      handleResult(await portalBookAction({ patientId, serviceId: service.id, doctorId, startISO: slot.startISO, reason }));
    });
  }

  if (booking) return <BookingConfirmed booking={booking} headingRef={headingRef} mode={mode} />;

  const daySummary = dateStr ? dateParts(dateStr) : null;
  const when = slot && daySummary ? `${daySummary.weekday} ${daySummary.day} ${daySummary.month}, ${slot.label}` : null;
  const summaryLine = [service?.name, step > 1 ? (doctor?.name ?? "Any doctor") : null, when].filter(Boolean).join(" · ");

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_20rem] lg:gap-12">
      <div className="min-w-0">
        {/* Progress */}
        <ol className="mb-6 grid grid-cols-4 gap-1.5" aria-label="Booking steps">
          {STEPS.map((s) => {
            const done = s.n < step;
            const current = s.n === step;
            return (
              <li key={s.n} aria-current={current ? "step" : undefined}>
                <span className={cn("block h-1 rounded-full transition-colors", done ? "bg-peacock" : current ? "bg-marigold" : "bg-line")} aria-hidden />
                <span className={cn("mt-1.5 block text-xs", current ? "font-semibold text-ink" : "text-muted")}>
                  {s.label}
                  {done && <span className="sr-only"> (done)</span>}
                </span>
              </li>
            );
          })}
        </ol>
        {summaryLine && step > 1 && <p className="-mt-2 mb-5 truncate text-sm text-ink-soft lg:hidden">{summaryLine}</p>}

        {notice && (
          <p role="alert" className="mb-6 rounded-xl border border-warning/25 bg-warning/8 px-4 py-3 text-sm text-warning">
            {notice}
          </p>
        )}

        {/* ───────── Step 1: need ───────── */}
        {step === 1 && (
          <section aria-labelledby={`${ids}-h1`}>
            <h2 id={`${ids}-h1`} ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">
              What do you need?
            </h2>
            <p className="mt-1.5 text-ink-soft">Pick the closest. Your dentist will advise you at the visit.</p>
            {needs.length === 0 ? (
              <p className="mt-6 rounded-2xl border border-dashed border-line p-6 text-ink-soft">
                Online booking isn&rsquo;t open yet. Please call{" "}
                <a href={clinic.tel} className="font-semibold text-peacock underline">
                  {clinic.phone}
                </a>{" "}
                to book.
              </p>
            ) : (
              <div className="mt-6">
                <NeedPicker needs={needs} needKey={needKey} onNeed={setNeedKey} serviceId={serviceId} onPick={pickService} />
              </div>
            )}
            <StepActions>
              <Button size="lg" variant="primary" disabled={!serviceId} onClick={() => goTo(2)}>
                Continue
              </Button>
            </StepActions>
          </section>
        )}

        {/* ───────── Step 2: doctor ───────── */}
        {step === 2 && (
          <section aria-labelledby={`${ids}-h2`}>
            <h2 id={`${ids}-h2`} ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">
              Who would you like to see?
            </h2>
            <p className="mt-2 text-ink-soft">Choosing &ldquo;any available doctor&rdquo; shows you the most times.</p>
            <fieldset className="mt-6 grid gap-2.5">
              <legend className="sr-only">Doctor</legend>
              <label className={optionClass}>
                <input type="radio" name="doctor" value="any" checked={doctorId === null} onChange={() => chooseDoctor(null)} className="sr-only" />
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-mist text-peacock">
                  <UsersRound className="size-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">Any available doctor</span>
                  <span className="block text-sm text-muted">We&rsquo;ll match you with the right dentist</span>
                </span>
                <RadioDot checked={doctorId === null} />
              </label>
              {doctors.map((d) => (
                <label key={d.id} className={optionClass}>
                  <input type="radio" name="doctor" value={d.id} checked={doctorId === d.id} onChange={() => chooseDoctor(d.id)} className="sr-only" />
                  <Avatar name={d.name} src={d.photoUrl} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{d.name}</span>
                    <span className="block truncate text-sm text-muted">{d.specialization}</span>
                  </span>
                  <RadioDot checked={doctorId === d.id} />
                </label>
              ))}
            </fieldset>
            <StepActions back={() => goTo(1)}>
              <Button size="lg" onClick={() => goTo(3)}>
                See available times
              </Button>
            </StepActions>
          </section>
        )}

        {/* ───────── Step 3: date + slot ───────── */}
        {step === 3 && (
          <section aria-labelledby={`${ids}-h3`}>
            <h2 id={`${ids}-h3`} ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">
              Pick a time
            </h2>
            <p className="mt-1.5 text-ink-soft">About {service?.durationMins ?? 30} minutes. India time.</p>

            {loadingDays || days === null ? (
              <div className="mt-6" role="status">
                <span className="sr-only">Loading available days…</span>
                <div className="flex gap-2 overflow-hidden">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <span key={i} className="h-24 w-[4.5rem] shrink-0 animate-pulse rounded-2xl bg-mist" />
                  ))}
                </div>
              </div>
            ) : days.every((d) => d.count === 0) ? (
              <div className="mt-6 rounded-2xl border border-dashed border-line bg-white p-6">
                <p className="font-semibold text-ink">No online times in the next two weeks{doctor ? ` with ${doctor.name}` : ""}.</p>
                <p className="mt-1 text-ink-soft">Call us and we&rsquo;ll find you a time, or try another doctor.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {doctor && (
                    <Button
                      variant="secondary"
                      onClick={() => {
                        chooseDoctor(null);
                        loadAvailability(serviceId, null);
                      }}
                    >
                      Try any available doctor
                    </Button>
                  )}
                  <a href={clinic.tel} className={buttonClass("primary")}>
                    <Phone className="size-4" aria-hidden />
                    Call {clinic.phone}
                  </a>
                </div>
              </div>
            ) : (
              <>
                <div className="mt-5">
                  <TimePicker
                    days={days}
                    dateStr={dateStr}
                    onDate={(d) => {
                      setDateStr(d);
                      setNotice(null);
                      loadSlots(d);
                    }}
                    slots={slots}
                    loadingSlots={loadingSlots}
                    slot={slot}
                    onSlot={setSlot}
                  />
                </div>
              </>
            )}
            <StepActions back={() => goTo(2)}>
              <Button size="lg" disabled={!slot} onClick={() => goTo(4)}>
                Continue
              </Button>
            </StepActions>
          </section>
        )}

        {/* ───────── Step 4: details ───────── */}
        {step === 4 && (
          <section aria-labelledby={`${ids}-h4`}>
            <h2 id={`${ids}-h4`} ref={headingRef} tabIndex={-1} className="text-2xl font-semibold outline-none sm:text-3xl">
              {mode === "portal" ? "Who is the appointment for?" : "Your details"}
            </h2>

            {mode === "portal" ? (
              <div className="mt-6 space-y-6">
                <fieldset aria-describedby={errors.patientId ? `${ids}-patient-error` : undefined}>
                  <legend className="sr-only">Patient</legend>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {patients.map((p) => (
                      <label key={p.id} className={optionClass}>
                        <input type="radio" name="patient" value={p.id} checked={patientId === p.id} onChange={() => setPatientId(p.id)} className="sr-only" />
                        <Avatar name={p.name} size={44} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-semibold text-ink">{p.name}</span>
                          <span className="block text-sm text-muted">{p.relation === "Self" ? "You" : p.relation}</span>
                        </span>
                        <RadioDot checked={patientId === p.id} />
                      </label>
                    ))}
                  </div>
                  {errors.patientId && (
                    <p id={`${ids}-patient-error`} role="alert" className="mt-2 text-sm text-danger">
                      {errors.patientId}
                    </p>
                  )}
                  <Link href="/portal/register?new=1" className="mt-3 inline-block text-sm font-semibold text-peacock underline underline-offset-4">
                    Add a family member
                  </Link>
                </fieldset>
                <ReasonField id={`${ids}-reason`} value={reason} onChange={setReason} error={errors.reason} />
                {errors.form && <FormError>{errors.form}</FormError>}
                <StepActions back={() => goTo(3)}>
                  <Button size="lg" variant="accent" onClick={confirmPortal} disabled={submitting} aria-busy={submitting}>
                    {submitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
                    {submitting ? "Booking…" : "Confirm booking"}
                  </Button>
                </StepActions>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <p className="text-ink-soft">We&rsquo;ll send a 6-digit code to confirm your number. No password needed.</p>
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="Full name" htmlFor={`${ids}-name`} error={errors.name} required>
                    <Input
                      id={`${ids}-name`}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      autoComplete="name"
                      aria-invalid={!!errors.name || undefined}
                      aria-describedby={errors.name ? `${ids}-name-error` : undefined}
                      disabled={!!otpSentTo}
                    />
                  </Field>
                  <Field label="Mobile number" htmlFor={`${ids}-phone`} error={errors.phone} required hint={otpSentTo ? undefined : "Indian mobile, 10 digits"}>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[0.95rem] text-muted">+91</span>
                      <Input
                        id={`${ids}-phone`}
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel-national"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="pl-12 tabular"
                        aria-invalid={!!errors.phone || undefined}
                        aria-describedby={errors.phone ? `${ids}-phone-error` : `${ids}-phone-hint`}
                        disabled={!!otpSentTo}
                      />
                    </div>
                  </Field>
                </div>
                <ReasonField id={`${ids}-reason`} value={reason} onChange={setReason} error={errors.reason} />

                {errors.form && !codeOpen && <FormError>{errors.form}</FormError>}
                <StepActions back={() => goTo(3)}>
                  {verifiedPhone && verifiedPhone === normalizePhone(phone) ? (
                    <Button size="lg" variant="accent" onClick={() => confirmGuest()} disabled={submitting} aria-busy={submitting}>
                      {submitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
                      {submitting ? "Booking…" : "Confirm booking"}
                    </Button>
                  ) : otpSentTo ? (
                    <Button size="lg" variant="accent" onClick={() => setCodeOpen(true)} aria-haspopup="dialog">
                      <KeyRound className="size-4" aria-hidden />
                      Enter code
                    </Button>
                  ) : (
                    <Button size="lg" variant="accent" onClick={sendCode} disabled={submitting} aria-busy={submitting} aria-haspopup="dialog">
                      {submitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
                      {submitting ? "Sending code…" : "Send code & book"}
                    </Button>
                  )}
                </StepActions>
                {otpSentTo && (
                  <CodeDialog
                    open={codeOpen}
                    phone={otpSentTo}
                    via={otpVia}
                    devCode={devCode}
                    summary={summaryLine}
                    code={code}
                    onCode={(c) => {
                      setCode(c);
                      if (errors.code) setErrors({});
                    }}
                    error={errors.code ?? errors.form ?? errors.name ?? errors.phone}
                    submitting={submitting}
                    resendIn={resendIn}
                    onResend={sendCode}
                    onChangeNumber={changeNumber}
                    onConfirm={confirmGuest}
                    onClose={() => setCodeOpen(false)}
                  />
                )}
                <p className="text-sm text-muted">
                  By booking you agree to receive appointment messages by SMS or WhatsApp. Already a patient?{" "}
                  <Link href="/auth/login?next=/portal/book" className="font-semibold text-peacock underline underline-offset-4">
                    Log in
                  </Link>{" "}
                  to book for family members.
                </p>
              </div>
            )}
          </section>
        )}
      </div>

      {/* ───────── Summary ───────── */}
      <aside aria-label="Your booking">
        <div className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft lg:sticky lg:top-24">
          <p className="font-display text-lg font-semibold text-ink">Your visit</p>
          <dl className="mt-3 divide-y divide-line text-sm">
            <SummaryRow icon={<Stethoscope className="size-4" aria-hidden />} label="Treatment" onChange={step > 1 ? () => goTo(1) : undefined}>
              {service ? service.name : <span className="text-muted">Not chosen yet</span>}
            </SummaryRow>
            <SummaryRow icon={<UserRound className="size-4" aria-hidden />} label="Doctor" onChange={step > 2 ? () => goTo(2) : undefined}>
              {doctor ? doctor.name : step > 1 ? "Any available doctor" : <span className="text-muted">Not chosen yet</span>}
            </SummaryRow>
            <SummaryRow icon={<CalendarDays className="size-4" aria-hidden />} label="When" onChange={step > 3 ? () => goTo(3) : undefined}>
              {slot && daySummary ? (
                <span className="tabular">
                  {daySummary.weekday} {daySummary.day} {daySummary.month}, {slot.label}
                </span>
              ) : (
                <span className="text-muted">Not chosen yet</span>
              )}
            </SummaryRow>
            {service && (
              <SummaryRow icon={<Clock3 className="size-4" aria-hidden />} label="Duration">
                About {service.durationMins} minutes
              </SummaryRow>
            )}
          </dl>
          {service && (
            <p className="mt-3 rounded-xl bg-mist-2 px-3 py-2.5 text-sm text-ink-soft">
              Your dentist explains your options and gives you a <strong className="text-ink">written estimate</strong> before any treatment.
            </p>
          )}
          <p className="mt-4 text-sm text-muted">
            Prefer to talk?{" "}
            <a href={clinic.tel} className="font-semibold text-peacock underline underline-offset-4">
              Call {clinic.phone}
            </a>
          </p>
        </div>
      </aside>
    </div>
  );
}

function RadioDot({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden
      className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-full border-2", checked ? "border-peacock bg-peacock text-white" : "border-line")}
    >
      {checked && <Check className="size-3.5" strokeWidth={3} />}
    </span>
  );
}

function StepActions({ back, children }: { back?: () => void; children: React.ReactNode }) {
  return (
    <div className="step-actions mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
      {back ? (
        <Button variant="ghost" onClick={back}>
          <ChevronLeft className="size-4" aria-hidden />
          Back
        </Button>
      ) : (
        <span />
      )}
      <div className="[&>button]:w-full sm:[&>button]:w-auto">{children}</div>
    </div>
  );
}

function SummaryRow({ icon, label, onChange, children }: { icon: React.ReactNode; label: string; onChange?: () => void; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-3">
      <span className="mt-0.5 text-peacock">{icon}</span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted">{label}</dt>
        <dd className="font-medium text-ink">{children}</dd>
      </div>
      {onChange && (
        <button type="button" onClick={onChange} className="text-xs font-semibold text-peacock underline underline-offset-4">
          Change<span className="sr-only"> {label.toLowerCase()}</span>
        </button>
      )}
    </div>
  );
}

function ReasonField({ id, value, onChange, error }: { id: string; value: string; onChange: (v: string) => void; error?: string }) {
  return (
    <Field label="Anything we should know? (optional)" htmlFor={id} error={error} hint="For example: pain in a lower back tooth for 3 days">
      <Textarea id={id} rows={3} maxLength={500} value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={error ? `${id}-error` : `${id}-hint`} />
    </Field>
  );
}

function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
      {children}
    </p>
  );
}
