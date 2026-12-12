"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";
import { saveAdmissionAction, type AdmissionState, type AdmissionValues } from "@/server/portal/actions";

const STEPS = [
  { title: "Personal", fields: ["firstName", "lastName", "relation", "dob", "gender", "bloodGroup", "occupation"] },
  { title: "Contact", fields: ["email", "address", "city", "pincode", "emergencyName", "emergencyPhone", "referredBy"] },
  { title: "Medical history", fields: ["conditions", "allergies", "medications", "pastDentalHistory", "pregnant", "smoker", "alcohol", "bleedingDisorder"] },
  { title: "Consent", fields: ["consentName", "consent"] },
] as const;

function stepOf(field: string) {
  const i = STEPS.findIndex((s) => (s.fields as readonly string[]).includes(field));
  return i === -1 ? STEPS.length - 1 : i;
}

export type AdmissionFormProps = {
  mode: "self" | "new" | "edit";
  patientId?: string;
  isSelf: boolean;
  initial: AdmissionValues;
  relations: string[];
  conditions: string[];
  bloodGroups: string[];
  clinicName: string;
  today: string;
};

export function AdmissionForm(props: AdmissionFormProps) {
  const { mode, patientId, isSelf, relations, conditions, bloodGroups, clinicName, today } = props;
  const [state, action] = useActionState<AdmissionState, FormData>(saveAdmissionAction, null);
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState(state);
  const values = state?.values ?? props.initial;
  const [gender, setGender] = useState(String(values.gender ?? ""));
  const errors = state?.fields ?? {};
  const formRef = useRef<HTMLFormElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const last = STEPS.length - 1;

  // When a submit comes back with field errors, jump to the first step that needs attention.
  if (state !== seen) {
    setSeen(state);
    const keys = Object.keys(state?.fields ?? {});
    if (keys.length) setStep(Math.min(...keys.map(stepOf)));
    if (state?.values) setGender(String(state.values.gender ?? ""));
  }

  useEffect(() => {
    const first = Object.keys(state?.fields ?? {})[0];
    if (first) document.getElementById(first)?.focus();
  }, [state]);

  const go = (to: number) => {
    setStep(to);
    requestAnimationFrame(() => {
      headingRef.current?.focus();
      headingRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
  };

  const validateStep = () => {
    const panel = formRef.current?.querySelector<HTMLElement>(`[data-step="${step}"]`);
    const controls = panel ? Array.from(panel.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")) : [];
    const bad = controls.find((c) => !c.checkValidity());
    if (bad) {
      bad.reportValidity();
      bad.focus();
      return false;
    }
    return true;
  };

  const v = (k: string) => (typeof values[k] === "string" ? (values[k] as string) : "");
  const b = (k: string) => values[k] === true;
  const selectedConditions = Array.isArray(values.conditions) ? values.conditions : [];
  const describe = (k: string, hint?: boolean) => (errors[k] ? `${k}-error` : hint ? `${k}-hint` : undefined);
  const invalid = (k: string) => (errors[k] ? true : undefined);

  return (
    <div className="grid gap-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12">
      {/* Progress */}
      <nav aria-label="Form progress" className="lg:sticky lg:top-36 lg:self-start">
        <ol className="flex gap-2 lg:flex-col lg:gap-1">
          {STEPS.map((s, i) => {
            const done = i < step;
            const current = i === step;
            return (
              <li key={s.title} className="flex-1 lg:flex-none">
                <button
                  type="button"
                  onClick={() => (i < step ? go(i) : undefined)}
                  disabled={i > step}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "flex w-full flex-col gap-2 text-left lg:flex-row lg:items-center lg:gap-3 lg:rounded-xl lg:px-3 lg:py-2.5",
                    current && "lg:bg-white lg:shadow-soft",
                    i > step && "cursor-default",
                  )}
                >
                  <span className={cn("h-1.5 w-full rounded-full lg:hidden", i <= step ? "bg-peacock" : "bg-line")} aria-hidden />
                  <span
                    aria-hidden
                    className={cn(
                      "hidden size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold lg:flex",
                      done ? "bg-peacock text-white" : current ? "bg-marigold text-ink" : "bg-mist text-muted",
                    )}
                  >
                    {done ? <Check className="size-3.5" /> : i + 1}
                  </span>
                  <span className={cn("text-xs font-medium lg:text-sm", current ? "text-ink" : "text-muted", "max-lg:sr-only", current && "max-lg:not-sr-only")}>
                    <span className="sr-only">Step {i + 1} of {STEPS.length}: </span>
                    {s.title}
                    {done && <span className="sr-only"> (done)</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <form
        key={state?.ts ?? "initial"}
        ref={formRef}
        action={action}
        noValidate
        onSubmit={(e) => {
          if (step < last) {
            e.preventDefault();
            if (validateStep()) go(step + 1);
          }
        }}
        className="min-w-0"
      >
        <input type="hidden" name="mode" value={mode} />
        {patientId && <input type="hidden" name="patientId" value={patientId} />}

        {state?.error && (
          <div className="mb-6">
            <FormMessage state={{ error: state.error }} />
          </div>
        )}

        <h2 ref={headingRef} tabIndex={-1} className="mb-1 scroll-mt-40 text-xl font-semibold outline-none">
          {STEPS[step].title}
        </h2>
        <p className="mb-6 text-sm text-muted">
          Step {step + 1} of {STEPS.length}
        </p>

        {/* 1. Personal */}
        <Panel index={0} step={step}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="First name" htmlFor="firstName" error={errors.firstName} required>
              <Input id="firstName" name="firstName" defaultValue={v("firstName")} autoComplete={isSelf ? "given-name" : "off"} required maxLength={60} aria-invalid={invalid("firstName")} aria-describedby={describe("firstName")} />
            </Field>
            <Field label="Last name" htmlFor="lastName" error={errors.lastName}>
              <Input id="lastName" name="lastName" defaultValue={v("lastName")} autoComplete={isSelf ? "family-name" : "off"} maxLength={60} aria-invalid={invalid("lastName")} aria-describedby={describe("lastName")} />
            </Field>
            {!isSelf && (
              <Field label="Relationship to you" htmlFor="relation" error={errors.relation} required className="sm:col-span-2">
                <Select id="relation" name="relation" defaultValue={v("relation")} required aria-invalid={invalid("relation")} aria-describedby={describe("relation")}>
                  <option value="" disabled>
                    Choose one
                  </option>
                  {relations.map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Date of birth" htmlFor="dob" error={errors.dob} required>
              <Input id="dob" name="dob" type="date" max={today} min="1900-01-01" defaultValue={v("dob")} autoComplete={isSelf ? "bday" : "off"} required aria-invalid={invalid("dob")} aria-describedby={describe("dob")} />
            </Field>
            <Field label="Blood group" htmlFor="bloodGroup" error={errors.bloodGroup} hint="Optional">
              <Select id="bloodGroup" name="bloodGroup" defaultValue={v("bloodGroup")} aria-describedby={describe("bloodGroup", true)}>
                <option value="">Not sure</option>
                {bloodGroups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </Select>
            </Field>
            <fieldset className="sm:col-span-2" aria-describedby={describe("gender")}>
              <legend className="mb-1.5 text-sm font-medium text-ink">
                Gender<span className="ml-0.5 text-danger" aria-hidden>*</span>
              </legend>
              <div className="flex flex-wrap gap-2">
                {[
                  ["FEMALE", "Female"],
                  ["MALE", "Male"],
                  ["OTHER", "Other"],
                ].map(([value, label], i) => (
                  <label key={value} className="cursor-pointer">
                    <input
                      id={i === 0 ? "gender" : undefined}
                      type="radio"
                      name="gender"
                      value={value}
                      defaultChecked={v("gender") === value}
                      onChange={() => setGender(value)}
                      required
                      className="peer sr-only"
                    />
                    <span className="flex h-11 items-center rounded-full bg-white px-5 text-sm font-medium text-ink ring-1 ring-line transition-colors peer-checked:bg-peacock peer-checked:text-white peer-checked:ring-peacock peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-peacock">
                      {label}
                    </span>
                  </label>
                ))}
              </div>
              {errors.gender && (
                <p id="gender-error" role="alert" className="mt-1.5 text-sm text-danger">
                  {errors.gender}
                </p>
              )}
            </fieldset>
            <Field label="Occupation" htmlFor="occupation" error={errors.occupation} hint="Optional" className="sm:col-span-2">
              <Input id="occupation" name="occupation" defaultValue={v("occupation")} maxLength={80} aria-describedby={describe("occupation", true)} />
            </Field>
          </div>
        </Panel>

        {/* 2. Contact & emergency */}
        <Panel index={1} step={step}>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Email" htmlFor="email" error={errors.email} hint="Optional. For receipts and reminders." className="sm:col-span-2">
              <Input id="email" name="email" type="email" defaultValue={v("email")} autoComplete={isSelf ? "email" : "off"} aria-invalid={invalid("email")} aria-describedby={describe("email", true)} />
            </Field>
            <Field label="Address" htmlFor="address" error={errors.address} required className="sm:col-span-2">
              <Textarea id="address" name="address" rows={2} defaultValue={v("address")} autoComplete={isSelf ? "street-address" : "off"} required minLength={5} maxLength={300} aria-invalid={invalid("address")} aria-describedby={describe("address")} />
            </Field>
            <Field label="City" htmlFor="city" error={errors.city} required>
              <Input id="city" name="city" defaultValue={v("city") || "Hosur"} autoComplete={isSelf ? "address-level2" : "off"} required minLength={2} aria-invalid={invalid("city")} aria-describedby={describe("city")} />
            </Field>
            <Field label="PIN code" htmlFor="pincode" error={errors.pincode} required>
              <Input id="pincode" name="pincode" inputMode="numeric" pattern="\d{6}" maxLength={6} defaultValue={v("pincode")} autoComplete={isSelf ? "postal-code" : "off"} required aria-invalid={invalid("pincode")} aria-describedby={describe("pincode")} className="tabular" />
            </Field>
          </div>
          <h3 className="mt-8 mb-1 text-base font-semibold">Emergency contact</h3>
          <p className="mb-4 text-sm text-muted">Someone we can call if you feel unwell during treatment.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Name" htmlFor="emergencyName" error={errors.emergencyName}>
              <Input id="emergencyName" name="emergencyName" defaultValue={v("emergencyName")} maxLength={80} aria-invalid={invalid("emergencyName")} aria-describedby={describe("emergencyName")} />
            </Field>
            <Field label="Mobile number" htmlFor="emergencyPhone" error={errors.emergencyPhone}>
              <Input id="emergencyPhone" name="emergencyPhone" type="tel" inputMode="numeric" defaultValue={v("emergencyPhone")} maxLength={14} aria-invalid={invalid("emergencyPhone")} aria-describedby={describe("emergencyPhone")} className="tabular" />
            </Field>
            <Field label="How did you hear about us?" htmlFor="referredBy" error={errors.referredBy} hint="Optional" className="sm:col-span-2">
              <Input id="referredBy" name="referredBy" defaultValue={v("referredBy")} maxLength={80} placeholder="A friend, Google, Practo…" aria-describedby={describe("referredBy", true)} />
            </Field>
          </div>
        </Panel>

        {/* 3. Medical history */}
        <Panel index={2} step={step}>
          <p className="mb-5 rounded-2xl bg-mist-2 px-4 py-3 text-sm text-ink-soft">
            Some conditions and medicines change how we numb, treat or prescribe. Only your care team at {clinicName} sees this.
          </p>
          <fieldset>
            <legend className="mb-2.5 text-sm font-medium text-ink">Do you have any of these conditions?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {conditions.map((c) => (
                <label key={c} className="flex cursor-pointer items-center gap-3 rounded-xl bg-white px-3.5 py-3 text-sm text-ink ring-1 ring-line has-[:checked]:bg-peacock/6 has-[:checked]:ring-peacock/40">
                  <input type="checkbox" name="conditions" value={c} defaultChecked={selectedConditions.includes(c)} className="size-[1.1rem] shrink-0 accent-peacock" />
                  {c}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-6 grid gap-5">
            <Field label="Allergies" htmlFor="allergies" error={errors.allergies} hint="Medicines (like penicillin), latex, foods. Leave blank if none.">
              <Textarea id="allergies" name="allergies" rows={2} defaultValue={v("allergies")} maxLength={500} aria-describedby={describe("allergies", true)} />
            </Field>
            <Field label="Medicines you take regularly" htmlFor="medications" error={errors.medications} hint="Include blood thinners, diabetes or BP tablets.">
              <Textarea id="medications" name="medications" rows={2} defaultValue={v("medications")} maxLength={500} aria-describedby={describe("medications", true)} />
            </Field>
            <Field label="Past dental treatment" htmlFor="pastDentalHistory" error={errors.pastDentalHistory} hint="Root canals, extractions, braces, implants, or any bad experiences we should know about.">
              <Textarea id="pastDentalHistory" name="pastDentalHistory" rows={3} defaultValue={v("pastDentalHistory")} maxLength={1000} aria-describedby={describe("pastDentalHistory", true)} />
            </Field>
          </div>
          <fieldset className="mt-6">
            <legend className="mb-2.5 text-sm font-medium text-ink">A few more questions</legend>
            <div className="divide-y divide-line overflow-hidden rounded-2xl bg-white ring-1 ring-line">
              {gender !== "MALE" && <Toggle name="pregnant" label="Pregnant or possibly pregnant" defaultChecked={b("pregnant")} />}
              <Toggle name="smoker" label="Smoke or chew tobacco" defaultChecked={b("smoker")} />
              <Toggle name="alcohol" label="Drink alcohol regularly" defaultChecked={b("alcohol")} />
              <Toggle name="bleedingDisorder" label="Bleed a lot after cuts or extractions" defaultChecked={b("bleedingDisorder")} />
            </div>
          </fieldset>
        </Panel>

        {/* 4. Consent */}
        <Panel index={3} step={step}>
          <div className="rounded-2xl border border-line bg-white p-5 text-sm leading-relaxed text-ink-soft">
            <p className="mb-3 flex items-center gap-2 font-semibold text-ink">
              <ShieldCheck className="size-4 text-peacock" aria-hidden />
              Consent for examination and treatment
            </p>
            <ul className="list-disc space-y-2 pl-5">
              <li>The information I have given is true and complete to the best of my knowledge. I will tell the clinic if my health or medicines change.</li>
              <li>I agree to a dental examination, including X-rays where the dentist needs them. Any treatment will be explained to me, with its cost, before it starts.</li>
              <li>I understand I can ask questions or refuse any treatment at any time.</li>
              <li>
                {clinicName} may store my health information to provide care, and contact me by SMS or WhatsApp about appointments and bills. My records are never sold or shared for marketing.
              </li>
            </ul>
          </div>
          <div className="mt-6 grid gap-5">
            <Field
              label={isSelf ? "Type your full name as your signature" : "Type your full name as parent or guardian signature"}
              htmlFor="consentName"
              error={errors.consentName}
              required
            >
              <Input id="consentName" name="consentName" defaultValue={v("consentName")} autoComplete="name" required minLength={2} maxLength={100} aria-invalid={invalid("consentName")} aria-describedby={describe("consentName")} className="font-display text-lg italic" />
            </Field>
            <div>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-mist-2 px-4 py-3.5 text-[0.95rem] text-ink">
                <input
                  id="consent"
                  type="checkbox"
                  name="consent"
                  defaultChecked={b("consent")}
                  required
                  aria-invalid={invalid("consent")}
                  aria-describedby={describe("consent")}
                  className="mt-0.5 size-5 shrink-0 accent-peacock"
                />
                <span>I have read and agree to the consent above{isSelf ? "" : " on behalf of this family member"}.</span>
              </label>
              {errors.consent && (
                <p id="consent-error" role="alert" className="mt-1.5 text-sm text-danger">
                  {errors.consent}
                </p>
              )}
            </div>
          </div>
        </Panel>

        <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          {step > 0 ? (
            <Button variant="ghost" onClick={() => go(step - 1)}>
              <ArrowLeft className="size-4" aria-hidden />
              Back
            </Button>
          ) : (
            <span />
          )}
          {step < last ? (
            <Button type="submit" size="lg" className="sm:min-w-44">
              Continue
            </Button>
          ) : (
            <SubmitButton size="lg" className="sm:min-w-44" pendingLabel="Saving">
              {mode === "edit" ? "Save changes" : mode === "new" ? "Add family member" : "Save and finish"}
            </SubmitButton>
          )}
        </div>
      </form>
    </div>
  );
}

function Panel({ index, step, children }: { index: number; step: number; children: ReactNode }) {
  return (
    <div data-step={index} hidden={index !== step} className={index === step ? "animate-fade" : undefined}>
      {children}
    </div>
  );
}

function Toggle({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 px-4 py-3.5 text-[0.95rem] text-ink">
      <span>{label}</span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" role="switch" name={name} defaultChecked={defaultChecked} className="peer sr-only" />
        <span
          aria-hidden
          className="h-7 w-12 rounded-full bg-line transition-colors peer-checked:bg-peacock peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-peacock after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
        />
      </span>
    </label>
  );
}
