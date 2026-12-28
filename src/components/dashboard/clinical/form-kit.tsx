"use client";

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from "react";
import { uploadLargeFiles } from "@/components/upload/direct-upload";
import { Loader2 } from "lucide-react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import type { ActionState } from "@/lib/validators";

/**
 * useActionState wired through onSubmit so React doesn't reset the form after a failed save
 * (React 19 resets uncontrolled fields after `<form action>` submissions).
 */
export function useFormAction(fn: (prev: ActionState, form: FormData) => Promise<ActionState>) {
  const [actionState, dispatch, actionPending] = useActionState(fn, null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const state: ActionState = uploadError ? { ok: false, error: uploadError } : actionState;
  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    if (submitter?.name) fd.set(submitter.name, submitter.value);
    setUploadError(null);
    setUploading(true);
    const err = await uploadLargeFiles(fd);
    setUploading(false);
    if (err) return setUploadError(err);
    startTransition(() => dispatch(fd));
  };
  return { state, onSubmit, pending: actionPending || uploading, fields: state?.fields ?? {} };
}

export function PendingButton({
  pending,
  children,
  pendingLabel,
  variant = "primary",
  size = "md",
  className,
  disabled,
  name,
  value,
}: {
  pending: boolean;
  children: ReactNode;
  pendingLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  disabled?: boolean;
  name?: string;
  value?: string;
}) {
  return (
    <button type="submit" name={name} value={value} disabled={pending || disabled} aria-busy={pending} className={buttonClass(variant, size, className)}>
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}
