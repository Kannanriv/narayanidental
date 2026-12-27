"use client";

import { useEffect, useId, useRef } from "react";
import { Loader2, MessageCircle, ShieldCheck, Smartphone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CODE_LENGTH, extractCode, setDigit } from "./otp-code";

/**
 * Centred dialog for the 6-digit booking code (native <dialog>: focus trap, Esc closes, focus returns).
 * Pasting or autofill fills every box; the 6th digit confirms on its own.
 */
export function CodeDialog({
  open,
  phone,
  via,
  devCode,
  summary,
  code,
  onCode,
  error,
  submitting,
  resendIn,
  onResend,
  onChangeNumber,
  onConfirm,
  onClose,
}: {
  open: boolean;
  phone: string;
  via: "SMS" | "WHATSAPP";
  devCode: string | null;
  summary: string;
  code: string;
  onCode: (code: string) => void;
  error?: string;
  submitting: boolean;
  resendIn: number;
  onResend: () => void;
  onChangeNumber: () => void;
  onConfirm: (code: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      setTimeout(() => boxes.current[Math.min(code.length, CODE_LENGTH - 1)]?.focus(), 50);
    }
    if (!open && d.open) d.close();
    // Focus the first empty box only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // A wrong code clears the boxes and puts the cursor back at the start.
  useEffect(() => {
    if (error && open) boxes.current[0]?.focus();
  }, [error, open]);

  function update(next: string) {
    onCode(next);
    boxes.current[Math.min(next.length, CODE_LENGTH - 1)]?.focus();
    if (next.length === CODE_LENGTH && next !== code && !submitting) onConfirm(next);
  }

  const Via = via === "WHATSAPP" ? MessageCircle : Smartphone;
  const masked = `+91 ${phone.slice(0, 5)} ${phone.slice(5)}`;

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-[26rem] bg-transparent p-0 backdrop:bg-ink/55 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="animate-pop relative overflow-hidden rounded-[1.75rem] bg-white shadow-lift motion-reduce:animate-none">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="absolute right-3 top-3 rounded-full p-2 text-muted transition-colors hover:bg-mist hover:text-ink"
            aria-label="Close"
          >
            <X className="size-5" aria-hidden />
          </button>

          <div className="px-6 pb-6 pt-8 text-center sm:px-8">
            <span
              className={cn(
                "mx-auto grid size-14 place-items-center rounded-2xl",
                via === "WHATSAPP" ? "bg-[#25D366]/12 text-[#128C4A]" : "bg-peacock/10 text-peacock",
              )}
              aria-hidden
            >
              <Via className="size-7" />
            </span>
            <h2 id={titleId} className="mt-4 text-2xl font-semibold text-ink">
              Enter your code
            </h2>
            <p id={descId} className="mt-1.5 text-[0.95rem] text-ink-soft">
              Sent {via === "WHATSAPP" ? "on WhatsApp" : "by SMS"} to <strong className="whitespace-nowrap text-ink tabular">{masked}</strong>
            </p>

            {devCode && (
              <p className="mx-auto mt-4 w-fit rounded-full border border-dashed border-warning/40 px-3 py-1 text-xs text-warning">
                Test mode: code <strong className="tabular tracking-widest">{devCode}</strong>
              </p>
            )}

            <fieldset className="mt-6" disabled={submitting}>
              <legend className="sr-only">6-digit code</legend>
              <div className="flex justify-center gap-2">
                {Array.from({ length: CODE_LENGTH }).map((_, i) => (
                  <input
                    key={i}
                    ref={(el) => {
                      boxes.current[i] = el;
                    }}
                    value={code[i] ?? ""}
                    inputMode="numeric"
                    autoComplete={i === 0 ? "one-time-code" : "off"}
                    aria-label={`Digit ${i + 1}`}
                    aria-invalid={!!error || undefined}
                    maxLength={CODE_LENGTH}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => {
                      const v = e.target.value;
                      // Autofill or paste lands as several digits in one box.
                      if (v.replace(/\D/g, "").length > 1) update(extractCode(v));
                      else update(setDigit(code, i, v.replace(/\D/g, "").slice(-1)));
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      update(extractCode(e.clipboardData.getData("text")));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !code[i] && i > 0) {
                        e.preventDefault();
                        update(code.slice(0, i - 1));
                      } else if (e.key === "Enter" && code.length === CODE_LENGTH) onConfirm(code);
                    }}
                    className={cn(
                      "h-14 w-11 rounded-xl border bg-mist-2 text-center font-display text-2xl font-semibold text-ink tabular outline-none transition-colors sm:w-12",
                      "focus:border-peacock focus:bg-white focus:ring-2 focus:ring-peacock/20",
                      error ? "border-danger/60" : code[i] ? "border-peacock/50 bg-white" : "border-line",
                    )}
                  />
                ))}
              </div>
            </fieldset>

            <p role="alert" className="mt-3 min-h-5 text-sm font-medium text-danger">
              {error}
            </p>

            <Button size="lg" variant="accent" className="mt-2 w-full" onClick={() => onConfirm(code)} disabled={submitting || code.length < CODE_LENGTH} aria-busy={submitting}>
              {submitting && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {submitting ? "Booking your visit…" : "Confirm booking"}
            </Button>
            <p className="mt-3 text-sm text-muted">{summary}</p>

            <div className="mt-5 flex items-center justify-center gap-5 border-t border-line pt-4 text-sm">
              <button
                type="button"
                onClick={onResend}
                disabled={resendIn > 0 || submitting}
                className="font-semibold text-peacock disabled:font-normal disabled:text-muted"
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
              </button>
              <span className="h-4 w-px bg-line" aria-hidden />
              <button type="button" onClick={onChangeNumber} disabled={submitting} className="font-semibold text-peacock">
                Change number
              </button>
            </div>
          </div>
          <p className="flex items-center justify-center gap-1.5 bg-mist-2 px-6 py-3 text-xs text-muted">
            <ShieldCheck className="size-3.5" aria-hidden />
            The code only confirms your number. No password needed.
          </p>
        </div>
      )}
    </dialog>
  );
}
