"use client";

import { useActionState, useEffect, useState } from "react";
import { Field, FormMessage, Input, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/validators";
import { updateProfileAction } from "@/server/portal/actions";

type Contact = { email: string; address: string; city: string; pincode: string; emergencyName: string; emergencyPhone: string };

export function ContactForm({ patientId, initial }: { patientId: string; initial: Contact }) {
  const [state, action] = useActionState<ActionState, FormData>(updateProfileAction, null);
  // Controlled so values survive the automatic form reset after a failed submit.
  const [values, setValues] = useState(initial);
  const errors = state?.fields ?? {};
  const set = (k: keyof Contact) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [k]: e.target.value }));
  const aria = (k: string, hint?: boolean) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": errors[k] ? `${k}-error` : hint ? `${k}-hint` : undefined,
  });

  useEffect(() => {
    const first = Object.keys(state?.fields ?? {})[0];
    if (first) document.getElementById(first)?.focus();
  }, [state]);

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="section" value="contact" />
      <input type="hidden" name="patientId" value={patientId} />
      <FormMessage state={state} />
      <Field label="Email" htmlFor="email" error={errors.email} hint="For receipts and reminders">
        <Input id="email" name="email" type="email" autoComplete="email" value={values.email} onChange={set("email")} {...aria("email", true)} />
      </Field>
      <Field label="Address" htmlFor="address" error={errors.address} required>
        <Textarea id="address" name="address" rows={2} autoComplete="street-address" value={values.address} onChange={set("address")} required {...aria("address")} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="City" htmlFor="city" error={errors.city} required>
          <Input id="city" name="city" autoComplete="address-level2" value={values.city} onChange={set("city")} required {...aria("city")} />
        </Field>
        <Field label="PIN code" htmlFor="pincode" error={errors.pincode} required>
          <Input id="pincode" name="pincode" inputMode="numeric" maxLength={6} autoComplete="postal-code" value={values.pincode} onChange={set("pincode")} required className="tabular" {...aria("pincode")} />
        </Field>
        <Field label="Emergency contact name" htmlFor="emergencyName" error={errors.emergencyName}>
          <Input id="emergencyName" name="emergencyName" value={values.emergencyName} onChange={set("emergencyName")} {...aria("emergencyName")} />
        </Field>
        <Field label="Emergency contact mobile" htmlFor="emergencyPhone" error={errors.emergencyPhone}>
          <Input id="emergencyPhone" name="emergencyPhone" type="tel" inputMode="numeric" value={values.emergencyPhone} onChange={set("emergencyPhone")} className="tabular" {...aria("emergencyPhone")} />
        </Field>
      </div>
      <SubmitButton pendingLabel="Saving">Save changes</SubmitButton>
    </form>
  );
}

export function NotificationForm({ smsOptIn, whatsappOptIn }: { smsOptIn: boolean; whatsappOptIn: boolean }) {
  const [state, action] = useActionState<ActionState, FormData>(updateProfileAction, null);
  const [sms, setSms] = useState(smsOptIn);
  const [wa, setWa] = useState(whatsappOptIn);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="section" value="notifications" />
      <FormMessage state={state} />
      <div className="divide-y divide-line overflow-hidden rounded-2xl ring-1 ring-line">
        <Switch name="smsOptIn" checked={sms} onChange={setSms} label="SMS" hint="Booking confirmations, reminders and receipts" />
        <Switch name="whatsappOptIn" checked={wa} onChange={setWa} label="WhatsApp" hint="The same updates, on WhatsApp" />
      </div>
      <p className="text-sm text-muted">Sign-in codes are always sent by SMS.</p>
      <SubmitButton variant="secondary" pendingLabel="Saving">
        Save preferences
      </SubmitButton>
    </form>
  );
}

function Switch({ name, checked, onChange, label, hint }: { name: string; checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 bg-white px-4 py-3.5">
      <span>
        <span className="block text-[0.95rem] font-medium text-ink">{label}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
      <span className="relative inline-flex shrink-0">
        <input type="checkbox" role="switch" name={name} checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span
          aria-hidden
          className="h-7 w-12 rounded-full bg-line transition-colors peer-checked:bg-peacock peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-peacock after:absolute after:top-1 after:left-1 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
        />
      </span>
    </label>
  );
}
