"use client";

import {
  cloneElement,
  createContext,
  isValidElement,
  startTransition,
  useActionState,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from "react";
import { useFormStatus } from "react-dom";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Label } from "@/components/ui/form";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { useDialog } from "./dialog";
import { uploadLargeFiles } from "@/components/upload/direct-upload";

type FormAction = (prev: ActionState, form: FormData) => Promise<ActionState>;

const FormCtx = createContext<{ state: ActionState; pending: boolean }>({ state: null, pending: false });

export const useActionFormState = () => useContext(FormCtx);

/**
 * Form wired to a server action with inline errors, field errors (`<FormField name>`), a pending state
 * (`<FormSubmit>`) and a success toast. Unlike a bare `<form action>`, it does not wipe what staff typed
 * when the server rejects the input. Closes the surrounding `<Dialog>` on success.
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  keepDialogOpen = false,
  showErrorBanner = true,
  id,
  onSuccess,
  "aria-label": ariaLabel,
}: {
  action: FormAction;
  /** Client-side callback after a successful submit (only usable from client components). */
  onSuccess?: () => void;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  keepDialogOpen?: boolean;
  showErrorBanner?: boolean;
  id?: string;
  "aria-label"?: string;
}) {
  const [actionState, dispatch, actionPending] = useActionState(action, null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const state: ActionState = useMemo(() => (uploadError ? { ok: false, error: uploadError } : actionState), [uploadError, actionState]);
  const pending = actionPending || uploading;
  const ref = useRef<HTMLFormElement>(null);
  const dialog = useDialog();
  const [toast, setToast] = useState<string | null>(null);
  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  });

  useEffect(() => {
    if (!state?.ok) return;
    if (resetOnSuccess) ref.current?.reset();
    onSuccessRef.current?.();
    if (dialog && !keepDialogOpen) dialog.close();
    // Success feedback is announced via a polite live region and fades out on its own.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reacting to a completed server action
    setToast(state.message ?? "Saved");
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [state, resetOnSuccess, dialog, keepDialogOpen]);

  return (
    <FormCtx.Provider value={{ state, pending }}>
      <form
        ref={ref}
        id={id}
        aria-label={ariaLabel}
        noValidate={false}
        className={className}
        onSubmit={async (e) => {
          e.preventDefault();
          const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
          const fd = new FormData(e.currentTarget, submitter ?? undefined);
          setUploadError(null);
          setUploading(true);
          const err = await uploadLargeFiles(fd);
          setUploading(false);
          if (err) return setUploadError(err);
          startTransition(() => dispatch(fd));
        }}
      >
        {showErrorBanner && state?.error && (
          <p role="alert" className="mb-4 rounded-xl border border-danger/20 bg-danger/5 px-4 py-3 text-sm text-danger">
            {state.error}
          </p>
        )}
        {children}
      </form>
      <Toast message={toast} />
    </FormCtx.Provider>
  );
}

export function Toast({ message }: { message: string | null }) {
  return (
    <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center px-4">
      {message && (
        <div className="animate-fade pointer-events-auto flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-white shadow-lift">
          <CheckCircle2 className="size-4 text-marigold" aria-hidden />
          {message}
        </div>
      )}
    </div>
  );
}

/** Submit button that shows a pending state for `ActionForm` and plain `<form action>` alike. */
export function FormSubmit({
  children,
  pendingLabel,
  variant = "primary",
  size = "md",
  className,
  name,
  value,
  disabled,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  name?: string;
  value?: string;
  disabled?: boolean;
}) {
  const ctx = useContext(FormCtx);
  const status = useFormStatus();
  const pending = ctx.pending || status.pending;
  return (
    <button type="submit" name={name} value={value} disabled={pending || disabled} aria-busy={pending} className={buttonClass(variant, size, className)}>
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

/**
 * Label + control + hint, with the server's field error for `name` shown inline.
 * The single child control gets `id`, `aria-invalid` and `aria-describedby` wired up.
 */
export function FormField({
  name,
  label,
  hint,
  required,
  className,
  children,
  id,
}: {
  name: string;
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: ReactNode;
  id?: string;
}) {
  const { state } = useContext(FormCtx);
  const error = state?.fields?.[name];
  const controlId = id ?? `f-${name}`;
  const describedBy = error ? `${controlId}-error` : hint ? `${controlId}-hint` : undefined;
  const child = isValidElement(children)
    ? cloneElement(children as ReactElement<Record<string, unknown>>, {
        id: controlId,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": describedBy,
      })
    : children;
  return (
    <div className={className}>
      <Label htmlFor={controlId}>
        {label}
        {required && (
          <span className="ml-0.5 text-danger" aria-hidden>
            *
          </span>
        )}
      </Label>
      {child}
      {error ? (
        <p id={`${controlId}-error`} className="mt-1.5 text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${controlId}-hint`} className="mt-1.5 text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Footer row for forms: actions right-aligned on desktop. */
export function FormActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap items-center justify-end gap-2 pt-2", className)}>{children}</div>;
}

/** Shows the server's field error for `name`, for composite controls not wrapped in FormField. */
export function FieldError({ name }: { name: string }) {
  const { state } = useContext(FormCtx);
  const error = state?.fields?.[name];
  return error ? <p className="mt-1.5 text-sm text-danger">{error}</p> : null;
}
