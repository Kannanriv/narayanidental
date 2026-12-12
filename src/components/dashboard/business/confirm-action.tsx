"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ActionState } from "@/lib/validators";
import { Toast } from "./action-form";

/** One-click button for a safe, reversible bound server action (approve, publish…). */
export function ActionButton({
  action,
  children,
  variant = "secondary",
  size = "sm",
  className,
  ariaLabel,
}: {
  action: () => Promise<ActionState | void>;
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  ariaLabel?: string;
}) {
  const [pending, start] = useTransition();
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-busy={pending}
        disabled={pending}
        className={buttonClass(variant, size, className)}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await action();
            if (res && res.error) setError(res.error);
            else {
              setToast((res && res.message) || "Done");
              setTimeout(() => setToast(null), 3200);
            }
          })
        }
      >
        {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {children}
      </button>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
      <Toast message={toast} />
    </>
  );
}

/**
 * A button that asks for confirmation in a native modal before running a (bound) server action.
 * Use for destructive or irreversible changes: cancel invoice, delete, deactivate.
 */
export function ConfirmAction({
  action,
  label,
  icon,
  title,
  body,
  confirmLabel,
  variant = "secondary",
  confirmVariant = "danger",
  size = "sm",
  className,
  ariaLabel,
  successMessage,
}: {
  action: () => Promise<ActionState | void>;
  label?: ReactNode;
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  variant?: ButtonVariant;
  confirmVariant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  ariaLabel?: string;
  successMessage?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const titleId = useId();

  const run = () =>
    start(async () => {
      setError(null);
      const res = await action();
      if (res && res.error) {
        setError(res.error);
        return;
      }
      ref.current?.close();
      setToast((res && res.message) || successMessage || "Done");
      setTimeout(() => setToast(null), 3200);
    });

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        onClick={() => {
          setError(null);
          ref.current?.showModal();
        }}
        className={variant === "ghost" && !label ? cn("rounded-lg p-2 text-muted hover:bg-danger/8 hover:text-danger", className) : buttonClass(variant, size, className)}
      >
        {icon}
        {label}
      </button>
      <dialog
        ref={ref}
        role="alertdialog"
        aria-labelledby={titleId}
        className="m-auto w-full max-w-md bg-transparent p-3 backdrop:bg-ink/45"
        onClick={(e) => {
          if (e.target === e.currentTarget && !pending) ref.current?.close();
        }}
      >
        <div className="rounded-[var(--radius-card)] border border-line bg-white p-5 shadow-lift">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          {body && <div className="mt-1.5 text-sm text-ink-soft">{body}</div>}
          {error && (
            <p role="alert" className="mt-3 rounded-xl border border-danger/20 bg-danger/5 px-3 py-2 text-sm text-danger">
              {error}
            </p>
          )}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className={buttonClass("ghost", "sm")} onClick={() => ref.current?.close()} disabled={pending}>
              Keep it
            </button>
            <button type="button" autoFocus className={buttonClass(confirmVariant, "sm")} onClick={run} disabled={pending} aria-busy={pending}>
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {confirmLabel}
            </button>
          </div>
        </div>
      </dialog>
      <Toast message={toast} />
    </>
  );
}
