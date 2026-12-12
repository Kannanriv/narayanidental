"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import { CalendarX2, X } from "lucide-react";
import { Button, buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { Field, FormMessage, Select, Textarea } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import type { ActionState } from "@/lib/validators";
import { cancelAppointmentAction } from "@/server/portal/actions";

const REASONS = ["I can't make it at this time", "I'm feeling better", "I'll book again later", "Booked by mistake", "Something else"];

/** "Cancel visit" button + confirmation dialog with an optional reason. */
export function CancelAppointmentButton({
  appointmentId,
  summary,
  variant = "ghost",
  size = "sm",
  className,
}: {
  appointmentId: string;
  summary: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, action] = useActionState<ActionState, FormData>(cancelAppointmentAction, null);
  const titleId = useId();

  useEffect(() => {
    if (state?.ok) dialog.current?.close();
  }, [state]);

  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
        <CalendarX2 className="size-4" aria-hidden />
        Cancel visit
      </Button>
      {state?.ok && (
        <p role="status" className="sr-only">
          {state.message}
        </p>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto w-[min(28rem,calc(100%-2rem))] rounded-[1.25rem] bg-white p-0 text-ink-soft shadow-lift backdrop:bg-ink/40"
      >
        <form action={action} className="p-6">
          <input type="hidden" name="appointmentId" value={appointmentId} />
          <div className="flex items-start justify-between gap-4">
            <h2 id={titleId} className="text-xl font-semibold">
              Cancel this visit?
            </h2>
            <button type="button" onClick={() => dialog.current?.close()} className="-m-2 rounded-full p-2 text-muted hover:bg-mist" aria-label="Close">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <p className="mt-1.5 text-sm text-muted">{summary}</p>

          <div className="mt-5 space-y-4">
            <FormMessage state={state?.ok ? null : state} />
            <Field label="Reason" htmlFor={`${titleId}-reason`} hint="This helps us offer the slot to someone else.">
              <Select id={`${titleId}-reason`} name="reason" defaultValue={REASONS[0]}>
                {REASONS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            </Field>
            <Field label="Anything else? (optional)" htmlFor={`${titleId}-details`}>
              <Textarea id={`${titleId}-details`} name="details" rows={2} maxLength={200} />
            </Field>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => dialog.current?.close()} className={buttonClass("secondary", "md")}>
              Keep my visit
            </button>
            <SubmitButton variant="danger" pendingLabel="Cancelling">
              Cancel visit
            </SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}
