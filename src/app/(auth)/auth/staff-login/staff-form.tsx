"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { staffLoginAction, type LoginState } from "@/server/auth/actions";

export function StaffLoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState<LoginState, FormData>(staffLoginAction, null);
  const emailRef = useRef<HTMLInputElement>(null);
  // Controlled so the email survives the form reset after a failed attempt.
  const [email, setEmail] = useState("");

  useEffect(() => {
    if (state?.error) emailRef.current?.focus();
  }, [state]);

  return (
    <form action={action} className="space-y-5">
      {next && <input type="hidden" name="next" value={next} />}
      <FormMessage state={state} />
      <Field label="Work email" htmlFor="email">
        <Input ref={emailRef} id="email" name="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required autoFocus aria-invalid={!!state?.error || undefined} />
      </Field>
      <Field label="Password" htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required aria-invalid={!!state?.error || undefined} />
      </Field>
      <SubmitButton size="lg" className="w-full" pendingLabel="Signing in">
        Sign in
      </SubmitButton>
    </form>
  );
}
