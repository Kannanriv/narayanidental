"use client";

import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { buttonClass, type ButtonSize, type ButtonVariant } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DialogCtx = createContext<{ close: () => void } | null>(null);

/** Inside a `<Dialog>`, returns `{ close }`; otherwise null. */
export const useDialog = () => useContext(DialogCtx);

/**
 * Modal built on the native `<dialog>` element (focus trap, Esc to close, inert background).
 * Content mounts only while open, so forms start fresh each time.
 */
export function Dialog({
  triggerLabel,
  triggerIcon,
  triggerVariant = "secondary",
  triggerSize = "sm",
  triggerClassName,
  triggerAriaLabel,
  title,
  description,
  children,
  size = "md",
  side = false,
}: {
  triggerLabel?: ReactNode;
  triggerIcon?: ReactNode;
  triggerVariant?: ButtonVariant;
  triggerSize?: ButtonSize;
  triggerClassName?: string;
  triggerAriaLabel?: string;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  /** Render as a right-hand sheet (good for long edit forms). */
  side?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const close = useCallback(() => setOpen(false), []);
  const ctx = useMemo(() => ({ close }), [close]);

  const widths = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" } as const;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={triggerAriaLabel}
        aria-haspopup="dialog"
        className={triggerVariant === "ghost" && !triggerLabel ? cn("rounded-lg p-2 text-muted hover:bg-mist hover:text-ink", triggerClassName) : buttonClass(triggerVariant, triggerSize, triggerClassName)}
      >
        {triggerIcon}
        {triggerLabel}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setOpen(false);
        }}
        className={cn(
          "m-0 w-full max-w-none bg-transparent p-0 text-ink-soft backdrop:bg-ink/45 backdrop:backdrop-blur-[2px]",
          side ? "ml-auto h-dvh max-h-dvh" : "mx-auto mt-[6vh] max-h-[88vh] px-3",
          widths[size],
        )}
      >
        {open && (
          <DialogCtx.Provider value={ctx}>
            <div
              className={cn(
                "animate-fade flex flex-col overflow-hidden bg-white shadow-lift",
                side ? "h-dvh border-l border-line" : "max-h-[88vh] rounded-[var(--radius-card)] border border-line",
              )}
            >
              <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <h2 id={titleId} className="text-lg font-semibold">
                    {title}
                  </h2>
                  {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
                </div>
                <button type="button" onClick={close} className="-mr-1 rounded-lg p-1.5 text-muted hover:bg-mist hover:text-ink" aria-label="Close">
                  <X className="size-5" aria-hidden />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
            </div>
          </DialogCtx.Provider>
        )}
      </dialog>
    </>
  );
}
