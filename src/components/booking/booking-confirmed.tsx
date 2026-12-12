"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { CalendarPlus, CircleCheckBig, MapPin, Phone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { formatDateLong, formatTime } from "@/lib/time";
import { formatINR } from "@/lib/utils";
import type { BookingConfirmation } from "@/server/appointments/actions";
import { buildIcs } from "./ics";
import { googleCalendarUrl } from "./types";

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

  return (
    <section aria-labelledby="booked-heading" className="mx-auto max-w-2xl">
      <div className="overflow-hidden rounded-[1.5rem] border border-line bg-white shadow-lift">
        <div className="relative bg-peacock px-6 pb-8 pt-10 text-white sm:px-10">
          <CircleCheckBig className="size-12 text-marigold animate-rise" aria-hidden />
          <h2 id="booked-heading" ref={headingRef} tabIndex={-1} className="mt-4 text-3xl font-semibold text-white outline-none sm:text-4xl">
            {booking.status === "CONFIRMED" ? `You're booked in, ${booking.patientName}` : `Request received, ${booking.patientName}`}
          </h2>
          <p className="mt-2 text-white/80">
            {booking.status === "CONFIRMED"
              ? "We've sent the details to your phone."
              : "We'll confirm your appointment by SMS shortly. You don't need to do anything else."}
          </p>
        </div>
        <dl className="grid gap-5 px-6 py-8 sm:grid-cols-2 sm:px-10">
          <div className="sm:col-span-2">
            <dt className="text-sm text-muted">Booking reference</dt>
            <dd className="font-display text-3xl font-semibold tracking-wide text-ink tabular">{booking.code}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">When</dt>
            <dd className="font-semibold text-ink">
              {formatDateLong(start)}
              <br />
              <span className="tabular">{formatTime(start)}</span>
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted">Treatment</dt>
            <dd className="font-semibold text-ink">
              {booking.serviceName}
              {booking.doctorName && <span className="block font-normal text-ink-soft">with {booking.doctorName}</span>}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-sm text-muted">Where</dt>
            <dd className="flex gap-2 font-medium text-ink">
              <MapPin className="mt-0.5 size-4 shrink-0 text-peacock" aria-hidden />
              {booking.address}
            </dd>
          </div>
        </dl>

        {booking.payUrl && (
          <div className="mx-6 mb-6 rounded-2xl border border-marigold/40 bg-marigold/10 p-5 sm:mx-10">
            <p className="font-semibold text-ink">Online bookings need a {formatINR(booking.advanceRupees)} advance</p>
            <p className="mt-1 text-sm text-ink-soft">Pay it now from your patient portal. Your invoice is ready.</p>
            <Link href={booking.payUrl} className={buttonClass("accent", "md", "mt-4")}>
              Pay {formatINR(booking.advanceRupees)}
            </Link>
          </div>
        )}

        <div className="flex flex-wrap gap-3 border-t border-line px-6 py-6 sm:px-10">
          <button type="button" onClick={downloadIcs} className={buttonClass("secondary", "md")}>
            <CalendarPlus className="size-4" aria-hidden />
            Add to calendar
          </button>
          <a href={googleCalendarUrl({ title, start, end, location: booking.address, details })} target="_blank" rel="noopener noreferrer" className={buttonClass("ghost", "md")}>
            Google Calendar
          </a>
          <Link href="/portal/appointments" className={buttonClass("primary", "md", "sm:ml-auto")}>
            Manage in portal
          </Link>
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        Need to change something?{" "}
        <a href={tel} className="inline-flex items-center gap-1 font-semibold text-peacock underline underline-offset-4">
          <Phone className="size-3.5" aria-hidden />
          Call {booking.phone}
        </a>
        {mode === "guest" && <> or reschedule from the patient portal, where you&rsquo;re now signed in.</>}
      </p>
    </section>
  );
}
