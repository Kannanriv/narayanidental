"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { CalendarPlus, MapPin, Phone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { formatTime } from "@/lib/time";
import { formatINR } from "@/lib/utils";
import type { BookingConfirmation } from "@/server/appointments/actions";
import { buildIcs } from "./ics";
import { googleCalendarUrl } from "./types";

const NOTCHES =
  "radial-gradient(circle at 0 50%, transparent 11px, #fff 11.5px) left / 51% 100% no-repeat, radial-gradient(circle at 100% 50%, transparent 11px, #fff 11.5px) right / 51% 100% no-repeat";

/** The "you're booked" moment: a drawn tick, then a ticket with the visit details and reference. */
export function BookingConfirmed({
  booking,
  headingRef,
  mode,
}: {
  booking: BookingConfirmation;
  headingRef: RefObject<HTMLHeadingElement | null>;
  mode: "guest" | "portal";
}) {
  const start = new Date(booking.startISO);
  const end = new Date(booking.endISO);
  const title = `${booking.serviceName} at ${booking.clinicName}`;
  const details = [`Appointment ${booking.code}`, booking.doctorName ? `With ${booking.doctorName}` : null, `Questions? Call ${booking.phone}`]
    .filter(Boolean)
    .join("\n");
  const confirmed = booking.status === "CONFIRMED";

  function downloadIcs() {
    const ics = buildIcs({ uid: `${booking.code}@narayanidental.in`, title, start, end, location: booking.address, description: details });
    const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${booking.code}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const tel = `tel:${booking.phone.replace(/[^\d+]/g, "")}`;
  const ist = (o: Intl.DateTimeFormatOptions) => start.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", ...o });
  const weekday = ist({ weekday: "long" });
  const dateLine = ist({ day: "numeric", month: "long", year: "numeric" });

  return (
    <section aria-labelledby="booked-heading" className="mx-auto max-w-lg py-2 text-center">
      {/* Drawn tick */}
      <div className="relative mx-auto size-20">
        <span className="absolute inset-0 animate-ring rounded-full bg-success/12 motion-reduce:animate-none" aria-hidden />
        <span className="absolute inset-2.5 grid animate-ring place-items-center rounded-full bg-success shadow-lift [animation-delay:80ms] motion-reduce:animate-none">
          <svg viewBox="0 0 24 24" className="size-8 text-white" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 12.5l4.5 4.5L19 7.5" strokeDasharray="48" className="animate-tick motion-reduce:animate-none" />
          </svg>
        </span>
      </div>

      <h2 id="booked-heading" ref={headingRef} tabIndex={-1} className="mt-6 text-3xl font-semibold text-ink outline-none sm:text-4xl">
        {confirmed ? `You're booked, ${booking.patientName}!` : `Request sent, ${booking.patientName}!`}
      </h2>
      <p className="mx-auto mt-2 max-w-sm text-ink-soft">
        {confirmed ? "See you soon. We've sent the details to your phone." : "Your time is held. The clinic will confirm by message shortly."}
      </p>

      {/* Ticket */}
      <div className="mt-8 animate-ticket text-left drop-shadow-[0_18px_28px_rgb(28_39_64/0.16)] motion-reduce:animate-none">
        <div className="rounded-t-[1.5rem] bg-peacock px-6 pb-6 pt-6 text-white">
          <p className="text-xs font-medium uppercase tracking-[0.14em] text-white/60">{weekday}</p>
          <p className="mt-1 font-display text-2xl font-semibold leading-tight">{dateLine}</p>
          <p className="mt-0.5 font-display text-4xl font-semibold tabular text-marigold">{formatTime(start)}</p>
          <p className="mt-4 font-medium">{booking.serviceName}</p>
          {booking.doctorName && <p className="text-sm text-white/70">with {booking.doctorName}</p>}
        </div>
        {/* Perforation: real see-through notches on both edges and a dashed tear line. */}
        <div className="relative h-6" style={{ background: NOTCHES }} aria-hidden>
          <span className="absolute inset-x-6 top-1/2 border-t-2 border-dashed border-line" />
        </div>
        <div className="rounded-b-[1.5rem] bg-white px-6 pb-6 pt-2">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Booking ref</p>
              <p className="whitespace-nowrap font-display text-2xl font-semibold tracking-wider text-ink tabular">{booking.code}</p>
            </div>
            <span className={confirmed ? "rounded-full bg-success/10 px-2.5 py-1 text-xs font-semibold text-success" : "rounded-full bg-marigold/15 px-2.5 py-1 text-xs font-semibold text-warning"}>
              {confirmed ? "Confirmed" : "Awaiting confirmation"}
            </span>
          </div>
          <p className="mt-4 flex gap-2 text-sm text-ink-soft">
            <MapPin className="mt-0.5 size-4 shrink-0 text-peacock" aria-hidden />
            {booking.address}
          </p>
        </div>
      </div>

      {booking.payUrl && (
        <div className="mt-5 rounded-2xl border border-marigold/40 bg-marigold/10 p-5 text-left">
          <p className="font-semibold text-ink">Online bookings need a {formatINR(booking.advanceRupees)} advance</p>
          <p className="mt-1 text-sm text-ink-soft">Pay it now from your patient portal. Your invoice is ready.</p>
          <Link href={booking.payUrl} className={buttonClass("accent", "md", "mt-4")}>
            Pay {formatINR(booking.advanceRupees)}
          </Link>
        </div>
      )}

      <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
        <button type="button" onClick={downloadIcs} className={buttonClass("secondary", "md", "w-full")}>
          <CalendarPlus className="size-4" aria-hidden />
          Add to calendar
        </button>
        <Link href="/portal/appointments" className={buttonClass("primary", "md", "w-full")}>
          Manage booking
        </Link>
      </div>
      <a
        href={googleCalendarUrl({ title, start, end, location: booking.address, details })}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-block text-sm font-semibold text-peacock underline underline-offset-4"
      >
        Add to Google Calendar
      </a>

      <p className="mt-6 text-sm text-muted">
        Need to change something?{" "}
        <a href={tel} className="inline-flex items-center gap-1 font-semibold text-peacock underline underline-offset-4">
          <Phone className="size-3.5" aria-hidden />
          Call {booking.phone}
        </a>
        {mode === "guest" && <> or use the patient portal. You&rsquo;re signed in.</>}
      </p>
    </section>
  );
}
