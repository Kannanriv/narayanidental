"use client";

import { useId, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A button that asks for confirmation in a modal dialog, then submits its enclosing <form>.
 * Put it inside a <form action={serverAction}>. Optional `children` inside the dialog (e.g. a reason field) are submitted too.
 */
export function ConfirmButton({
  label,
  title,
  body,
  confirmLabel,
  variant = "secondary",
  confirmVariant = "danger",
  size = "sm",
  className,
  icon,
  children,
  iconOnly,
}: {
  label: string;
  title: string;
  body?: ReactNode;
  confirmLabel: string;
  variant?: ButtonVariant;
  confirmVariant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  icon?: ReactNode;
  children?: ReactNode;
  iconOnly?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={iconOnly ? cn("rounded-lg p-1.5 text-muted transition-colors hover:bg-danger/8 hover:text-danger", className) : buttonClass(variant, size, className)}
        aria-label={iconOnly ? label : undefined}
        title={iconOnly ? label : undefined}
      >
        {icon}
        {!iconOnly && label}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-line bg-white p-0 text-left shadow-lift backdrop:bg-ink/40"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        <div className="p-5">
          <h2 id={titleId} className="text-lg font-semibold">
            {title}
          </h2>
          {body && <div className="mt-1.5 text-sm text-muted">{body}</div>}
          {children && <div className="mt-4">{children}</div>}
        </div>
        <div className="flex justify-end gap-2 border-t border-line bg-mist-2/50 px-5 py-3">
          <button type="button" className={buttonClass("ghost", "sm")} onClick={() => ref.current?.close()}>
            Keep it
          </button>
          <DialogSubmit variant={confirmVariant}>{confirmLabel}</DialogSubmit>
        </div>
      </dialog>
    </>
  );
}

function DialogSubmit({ children, variant }: { children: ReactNode; variant: ButtonVariant }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={buttonClass(variant, "sm")}
      onClick={(e) => {
        const btn = e.currentTarget;
        // Close once the browser accepts the form (required fields filled).
        if (btn.form?.checkValidity()) window.setTimeout(() => btn.closest("dialog")?.close(), 0);
      }}
    >
      {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
