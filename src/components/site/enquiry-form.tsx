"use client";

import { startTransition, useActionState } from "react";
import { CircleCheckBig, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import type { ActionState } from "@/lib/validators";
import { submitEnquiryAction } from "@/server/site/actions";

const SUBJECTS = ["Tooth pain or emergency", "Root canal treatment", "Dental implants", "Braces or aligners", "Check-up and cleaning", "Cost estimate", "Something else"];

export function EnquiryForm({ source = "contact-form" }: { source?: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(submitEnquiryAction, null);
  const f = state?.fields ?? {};

  if (state?.ok)
    return (
      <div role="status" className="flex flex-col items-start rounded-[var(--radius-card)] border border-success/20 bg-success/5 p-8">
        <CircleCheckBig className="size-10 text-success" aria-hidden />
        <h3 className="mt-4 text-2xl font-semibold">Message sent</h3>
        <p className="mt-2 leading-relaxed text-ink-soft">{state.message}</p>
      </div>
    );

  const err = (k: string) => (f[k] ? { "aria-invalid": true as const, "aria-describedby": `enq-${k}-error` } : {});

  return (
    <form
      noValidate
      onSubmit={(e) => {
        // Submit via a transition (not the form action) so React keeps what the visitor typed if validation fails.
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="grid gap-5 sm:grid-cols-2">
      <input type="hidden" name="source" value={source} />
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="enq-company">Company website</label>
        <input id="enq-company" name="company_website" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <Field label="Your name" htmlFor="enq-name" error={f.name} required>
        <Input id="enq-name" name="name" autoComplete="name" required {...err("name")} />
      </Field>
      <Field label="Mobile number" htmlFor="enq-phone" error={f.phone} required hint="We'll call you back on this number">
        <Input id="enq-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" required placeholder="98765 43210" {...err("phone")} />
      </Field>
      <Field label="Email (optional)" htmlFor="enq-email" error={f.email}>
        <Input id="enq-email" name="email" type="email" autoComplete="email" {...err("email")} />
      </Field>
      <Field label="What is it about?" htmlFor="enq-subject" error={f.subject}>
        <Select id="enq-subject" name="subject" defaultValue="">
          <option value="">Choose a topic</option>
          {SUBJECTS.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
      </Field>
      <Field label="Message" htmlFor="enq-message" error={f.message} required className="sm:col-span-2">
        <Textarea id="enq-message" name="message" rows={5} required placeholder="Tell us what's bothering you, or what you'd like to know." {...err("message")} />
      </Field>
      <div className="flex flex-col gap-4 sm:col-span-2">
        <FormMessage state={state?.error ? { error: state.error } : null} />
        <Button type="submit" size="lg" disabled={pending} aria-busy={pending} className="w-full sm:w-auto sm:self-start">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          {pending ? "Sending…" : "Send message"}
        </Button>
        <p className="text-sm text-muted">We use your details only to reply to this message.</p>
      </div>
    </form>
  );
}
