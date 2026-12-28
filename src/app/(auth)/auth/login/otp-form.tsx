"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ArrowLeft, KeyRound, Loader2 } from "lucide-react";
import { Field, Input } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { cn } from "@/lib/utils";
import { sendOtpAction, verifyOtpAction, type OtpState } from "@/server/auth/actions";

type State = OtpState & { sentAt?: number };

const RESEND_SECONDS = 30;

async function otpReducer(prev: State, form: FormData): Promise<State> {
  if (prev.step !== "code") {
    const res = await sendOtpAction(prev, form);
    return res.step === "code" ? { ...res, sentAt: Date.now() } : res;
  }
  const intent = form.get("intent");
  const res = await verifyOtpAction(prev, form);
  if (intent === "resend") {
    // A failed resend (e.g. rate limit) keeps the person on the code step.
    if (res.step !== "code") return { ...prev, error: res.error, message: undefined };
    return { ...res, sentAt: Date.now() };
  }
  if (intent === "change") return { ...res, error: undefined, message: undefined, devCode: undefined };
  return { ...res, sentAt: prev.sentAt };
}

export function OtpLoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<State, FormData>(otpReducer, { step: "phone" });

  return state.step === "code" ? (
    <CodeStep key={state.sentAt} state={state} action={action} pending={pending} next={next} />
  ) : (
    <PhoneStep state={state} action={action} next={next} />
  );
}

function PhoneStep({ state, action, next }: { state: State; action: (f: FormData) => void; next?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state.error) ref.current?.focus();
  }, [state]);

  return (
    <form action={action} noValidate className="space-y-5">
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Mobile number" htmlFor="phone" error={state.error} hint="We'll text you a 6-digit code to sign in. No password needed.">
        <div className="flex">
          <span className="inline-flex h-12 items-center rounded-l-xl border border-r-0 border-line bg-mist-2 px-3.5 text-[0.95rem] font-medium text-ink-soft select-none">
            +91
          </span>
          <Input
            ref={ref}
            id="phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="98765 43210"
            maxLength={14}
            defaultValue={state.phone ?? ""}
            required
            autoFocus
            aria-invalid={!!state.error || undefined}
            aria-describedby={state.error ? "phone-error" : "phone-hint"}
            className="tabular h-12 rounded-l-none text-[1.05rem] tracking-wide"
          />
        </div>
      </Field>
      <SubmitButton size="lg" className="w-full" pendingLabel="Sending code">
        Send code
      </SubmitButton>
    </form>
  );
}

function CodeStep({ state, action, pending, next }: { state: State; action: (f: FormData) => void; pending: boolean; next?: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState(() => {
    const elapsed = state.sentAt ? Math.floor((Date.now() - state.sentAt) / 1000) : 0;
    return Math.max(0, RESEND_SECONDS - elapsed);
  });

  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);

  useEffect(() => {
    codeRef.current?.focus();
    if (state.error) codeRef.current?.select();
  }, [state]);

  const masked = state.phone ? `+91 ${state.phone.slice(0, 5)} ${state.phone.slice(5)}` : "your phone";

  return (
    <form ref={formRef} action={action} noValidate className="space-y-5">
      {next && <input type="hidden" name="next" value={next} />}

      <div>
        <p className="text-[0.95rem] text-ink-soft">
          Enter the code we sent{state.channel === "WHATSAPP" ? " on WhatsApp" : ""} to <span className="tabular font-semibold whitespace-nowrap text-ink">{masked}</span>.
        </p>
        <button
          type="submit"
          name="intent"
          value="change"
          formNoValidate
          className="mt-1 inline-flex items-center gap-1 text-sm font-medium text-peacock underline-offset-4 hover:underline"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Change number
        </button>
      </div>

      {state.devCode && (
        <div className="flex items-start gap-3 rounded-2xl border border-dashed border-marigold bg-marigold/10 px-4 py-3 text-sm text-ink">
          <KeyRound className="mt-0.5 size-4 shrink-0 text-marigold-600" aria-hidden />
          <p>
            <span className="font-semibold">Demo mode.</span> Messages aren&apos;t switched on yet, so your code is{" "}
            <span className="tabular font-semibold tracking-widest">{state.devCode}</span>.
          </p>
        </div>
      )}

      <Field label="6-digit code" htmlFor="code" error={state.error}>
        <Input
          ref={codeRef}
          id="code"
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{6}"
          maxLength={6}
          placeholder="••••••"
          required
          aria-invalid={!!state.error || undefined}
          aria-describedby={state.error ? "code-error" : undefined}
          onChange={(e) => {
            const digits = e.currentTarget.value.replace(/\D/g, "").slice(0, 6);
            if (digits !== e.currentTarget.value) e.currentTarget.value = digits;
            if (digits.length === 6 && !pending) formRef.current?.requestSubmit();
          }}
          className="tabular h-14 text-center font-display text-2xl tracking-[0.5em] placeholder:tracking-[0.5em]"
        />
      </Field>

      {state.message && !state.error && (
        <p role="status" className="sr-only">
          {state.message}.
        </p>
      )}

      <SubmitButton size="lg" className="w-full" pendingLabel="Checking">
        Verify and sign in
      </SubmitButton>

      <div className="text-center text-sm text-muted" aria-live="polite">
        {left > 0 ? (
          <span>
            Didn&apos;t get it? You can resend in <span className="tabular font-medium text-ink">0:{String(left).padStart(2, "0")}</span>
          </span>
        ) : (
          <button
            type="submit"
            name="intent"
            value="resend"
            formNoValidate
            disabled={pending}
            className={cn("inline-flex items-center gap-1.5 font-medium text-peacock underline-offset-4 hover:underline", pending && "opacity-60")}
          >
            {pending && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
            Resend code
          </button>
        )}
      </div>
    </form>
  );
}
