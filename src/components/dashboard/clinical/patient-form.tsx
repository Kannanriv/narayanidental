"use client";

import { Checkbox, Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { createPatientAction, saveMedicalHistoryAction, updatePatientAction } from "@/server/clinical/actions";
import { PendingButton, useFormAction } from "./form-kit";

export type PatientDefaults = {
  id?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  relation?: string;
  gender?: string | null;
  dob?: string | null;
  email?: string | null;
  bloodGroup?: string | null;
  address?: string | null;
  city?: string | null;
  pincode?: string | null;
  occupation?: string | null;
  emergencyName?: string | null;
  emergencyPhone?: string | null;
  referredBy?: string | null;
  notes?: string | null;
};

export type HistoryDefaults = {
  conditions?: string[];
  allergies?: string | null;
  medications?: string | null;
  pastDentalHistory?: string | null;
  pregnant?: boolean;
  smoker?: boolean;
  alcohol?: boolean;
  bleedingDisorder?: boolean;
  consentSigned?: boolean;
  consentName?: string | null;
};

type Lists = { conditions: readonly string[]; bloodGroups: readonly string[]; relations: readonly string[] };

function Group({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-x-6 gap-y-4 border-t border-line py-6 first:border-0 first:pt-0 lg:grid-cols-[14rem_minmax(0,1fr)]">
      <legend className="contents">
        <span className="block">
          <span className="block font-sans text-[0.95rem] font-semibold text-ink">{title}</span>
          {description && <span className="mt-1 block text-sm text-muted">{description}</span>}
        </span>
      </legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function PatientFields({ d, f, lists, today }: { d: PatientDefaults; f: Record<string, string>; lists: Lists; today: string }) {
  const err = (k: string) => f[k];
  return (
    <>
      <Group title="Personal details" description="Name and phone are enough to start; the rest can be filled later.">
        <Field label="First name" htmlFor="firstName" required error={err("firstName")}>
          <Input id="firstName" name="firstName" defaultValue={d.firstName} autoComplete="off" aria-invalid={!!err("firstName")} required />
        </Field>
        <Field label="Last name" htmlFor="lastName" error={err("lastName")}>
          <Input id="lastName" name="lastName" defaultValue={d.lastName} autoComplete="off" />
        </Field>
        <Field label="Gender" htmlFor="gender" error={err("gender")}>
          <Select id="gender" name="gender" defaultValue={d.gender ?? ""}>
            <option value="">Not recorded</option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
          </Select>
        </Field>
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-3">
          <Field label="Date of birth" htmlFor="dob" error={err("dob")}>
            <Input id="dob" name="dob" type="date" max={today} defaultValue={d.dob ?? ""} className="tabular" aria-invalid={!!err("dob")} />
          </Field>
          <Field label="or age" htmlFor="age" error={err("age")}>
            <Input id="age" name="age" type="number" min={0} max={120} inputMode="numeric" aria-invalid={!!err("age")} />
          </Field>
        </div>
        <Field label="Blood group" htmlFor="bloodGroup">
          <Select id="bloodGroup" name="bloodGroup" defaultValue={d.bloodGroup ?? ""}>
            <option value="">Unknown</option>
            {lists.bloodGroups.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </Select>
        </Field>
        <Field label="Occupation" htmlFor="occupation">
          <Input id="occupation" name="occupation" defaultValue={d.occupation ?? ""} />
        </Field>
      </Group>

      <Group title="Contact" description="The mobile number is also the patient's portal login.">
        <Field label="Mobile number" htmlFor="phone" required error={err("phone")}>
          <Input id="phone" name="phone" inputMode="tel" defaultValue={d.phone} className="tabular" aria-invalid={!!err("phone")} required />
        </Field>
        <Field label="Relation to account holder" htmlFor="relation" hint="Use when a family shares one number.">
          <Select id="relation" name="relation" defaultValue={d.relation ?? "Self"}>
            {lists.relations.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        <Field label="Email" htmlFor="email" error={err("email")}>
          <Input id="email" name="email" type="email" defaultValue={d.email ?? ""} aria-invalid={!!err("email")} />
        </Field>
        <Field label="Referred by" htmlFor="referredBy">
          <Input id="referredBy" name="referredBy" defaultValue={d.referredBy ?? ""} placeholder="Friend, Google, Practo…" />
        </Field>
        <Field label="Address" htmlFor="address" className="sm:col-span-2">
          <Input id="address" name="address" defaultValue={d.address ?? ""} autoComplete="off" />
        </Field>
        <Field label="City" htmlFor="city">
          <Input id="city" name="city" defaultValue={d.city ?? "Hosur"} />
        </Field>
        <Field label="PIN code" htmlFor="pincode" error={err("pincode")}>
          <Input id="pincode" name="pincode" inputMode="numeric" maxLength={6} defaultValue={d.pincode ?? ""} className="tabular" aria-invalid={!!err("pincode")} />
        </Field>
      </Group>

      <Group title="Emergency contact">
        <Field label="Name" htmlFor="emergencyName">
          <Input id="emergencyName" name="emergencyName" defaultValue={d.emergencyName ?? ""} />
        </Field>
        <Field label="Phone" htmlFor="emergencyPhone" error={err("emergencyPhone")}>
          <Input id="emergencyPhone" name="emergencyPhone" inputMode="tel" defaultValue={d.emergencyPhone ?? ""} className="tabular" aria-invalid={!!err("emergencyPhone")} />
        </Field>
        <Field label="Desk notes" htmlFor="notes" className="sm:col-span-2" hint="Staff only, e.g. prefers evening slots, needs wheelchair access.">
          <Textarea id="notes" name="notes" rows={2} defaultValue={d.notes ?? ""} />
        </Field>
      </Group>
    </>
  );
}

function HistoryFields({ h, f, lists }: { h: HistoryDefaults; f: Record<string, string>; lists: Lists }) {
  return (
    <>
      <Group title="Medical history" description="Ask about every item. Allergies and blood thinners show as alerts on every screen.">
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-sm font-medium text-ink">Conditions</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {lists.conditions.map((c) => (
              <Checkbox key={c} name="conditions" value={c} defaultChecked={h.conditions?.includes(c)} label={c} />
            ))}
          </div>
        </fieldset>
        <Field label="Allergies" htmlFor="allergies" hint="Drugs (penicillin, NSAIDs), latex, local anaesthetic. Leave blank if none." error={f.allergies}>
          <Textarea id="allergies" name="allergies" rows={2} defaultValue={h.allergies ?? ""} />
        </Field>
        <Field label="Current medicines" htmlFor="medications" error={f.medications}>
          <Textarea id="medications" name="medications" rows={2} defaultValue={h.medications ?? ""} />
        </Field>
        <Field label="Past dental history" htmlFor="pastDentalHistory" className="sm:col-span-2">
          <Textarea id="pastDentalHistory" name="pastDentalHistory" rows={2} defaultValue={h.pastDentalHistory ?? ""} />
        </Field>
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
          <Checkbox name="bleedingDisorder" defaultChecked={h.bleedingDisorder} label="Bleeding disorder or on blood thinners" />
          <Checkbox name="pregnant" defaultChecked={h.pregnant} label="Pregnant or breastfeeding" />
          <Checkbox name="smoker" defaultChecked={h.smoker} label="Smokes or chews tobacco" />
          <Checkbox name="alcohol" defaultChecked={h.alcohol} label="Drinks alcohol regularly" />
        </div>
      </Group>
      <Group title="Consent" description="Explained at the desk and signed on the printed form.">
        <Checkbox
          name="consentSigned"
          defaultChecked={h.consentSigned}
          className="sm:col-span-2"
          label="The patient (or guardian) has read and signed the treatment consent form"
        />
        <Field label="Signed by" htmlFor="consentName" error={f.consentName} hint="Full name of the patient or guardian.">
          <Input id="consentName" name="consentName" defaultValue={h.consentName ?? ""} aria-invalid={!!f.consentName} />
        </Field>
      </Group>
    </>
  );
}

export function NewPatientForm({ lists, today }: { lists: Lists; today: string }) {
  const { state, onSubmit, pending, fields } = useFormAction(createPatientAction);
  return (
    <form onSubmit={onSubmit} className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:p-6" noValidate>
      <PatientFields d={{}} f={fields} lists={lists} today={today} />
      <HistoryFields h={{}} f={fields} lists={lists} />
      <div className="sticky bottom-0 -mx-5 -mb-5 flex flex-wrap items-center justify-end gap-3 rounded-b-[var(--radius-card)] border-t border-line bg-white/95 px-5 py-3 backdrop-blur sm:-mx-6 sm:-mb-6 sm:px-6">
        <div className="mr-auto">
          <FormMessage state={state} />
        </div>
        <PendingButton pending={pending} pendingLabel="Admitting">
          Admit patient
        </PendingButton>
      </div>
    </form>
  );
}

export function EditPatientForm({ d, lists, today }: { d: PatientDefaults; lists: Lists; today: string }) {
  const { state, onSubmit, pending, fields } = useFormAction(updatePatientAction);
  return (
    <form onSubmit={onSubmit} className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:p-6" noValidate>
      <input type="hidden" name="patientId" value={d.id} />
      <PatientFields d={d} f={fields} lists={lists} today={today} />
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <div className="mr-auto">
          <FormMessage state={state} />
        </div>
        <PendingButton pending={pending} pendingLabel="Saving">
          Save changes
        </PendingButton>
      </div>
    </form>
  );
}

export function MedicalHistoryForm({ patientId, h, lists }: { patientId: string; h: HistoryDefaults; lists: Lists }) {
  const { state, onSubmit, pending, fields } = useFormAction(saveMedicalHistoryAction);
  return (
    <form onSubmit={onSubmit} className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-soft sm:p-6">
      <input type="hidden" name="patientId" value={patientId} />
      <HistoryFields h={h} f={fields} lists={lists} />
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-4">
        <div className="mr-auto">
          <FormMessage state={state} />
        </div>
        <PendingButton pending={pending} pendingLabel="Saving">
          Save medical history
        </PendingButton>
      </div>
    </form>
  );
}
