import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarX2, Phone } from "lucide-react";
import { ReschedulePicker, type SlotGroup } from "@/components/portal/reschedule-picker";
import { PageHeading } from "@/components/portal/ui";
import { EmptyState } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDateStr, formatDateTime, formatTime, isValidDateStr } from "@/lib/time";
import { cn } from "@/lib/utils";
import { getAvailabilityStrip, getAvailableSlots } from "@/server/appointments/service";
import { groupSlots } from "@/server/appointments/slots";
import { requirePatient } from "@/server/auth/session";
import { param, withP, type SearchParamsInput } from "@/server/portal/context";
import { changeBlockedReason } from "@/server/portal/rules";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Reschedule" };

const dayNum = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric" });
const wd = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });

export default async function ReschedulePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SearchParamsInput }) {
  const { id } = await params;
  const sp = (await searchParams) ?? {};
  const account = await requirePatient();
  const appt = await db.appointment.findFirst({
    where: { id, patient: { accountId: account.id, deletedAt: null } },
    include: { service: true, doctor: { include: { user: { select: { name: true } } } } },
  });
  if (!appt) notFound();

  const back = withP("/portal/appointments", appt.patientId);
  const settings = await getSettings();
  const blocked = changeBlockedReason(appt) ?? (appt.serviceId ? null : "This visit needs to be moved by the clinic. Call us and we'll find a new time.");

  const header = (
    <>
      <Link href={back} className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-peacock underline-offset-4 hover:underline">
        <ArrowLeft className="size-4" aria-hidden />
        Back to appointments
      </Link>
      <PageHeading
        title="Choose a new time"
        description={
          <>
            {appt.service?.name ?? "Your visit"}
            {appt.doctor ? ` with ${appt.doctor.title} ${appt.doctor.user.name}` : ""}, currently {formatDateTime(appt.startAt)}.
          </>
        }
      />
    </>
  );

  if (blocked || !appt.serviceId) {
    return (
      <div>
        {header}
        <EmptyState
          icon={<Phone className="size-8" />}
          title="Let's sort this out by phone"
          action={
            <a href={`tel:${settings.phone.replace(/\s/g, "")}`} className="inline-flex h-11 items-center rounded-full bg-peacock px-5 font-semibold text-white">
              Call {settings.phone}
            </a>
          }
        >
          {blocked}
        </EmptyState>
      </div>
    );
  }

  const strip = await getAvailabilityStrip(appt.serviceId, appt.doctorId, 14);
  const requested = param(sp, "date");
  const selected =
    requested && isValidDateStr(requested) && strip.some((d) => d.dateStr === requested) ? requested : (strip.find((d) => d.count > 0)?.dateStr ?? strip[0]?.dateStr);
  const slots = selected ? await getAvailableSlots({ serviceId: appt.serviceId, doctorId: appt.doctorId, dateStr: selected }) : [];
  const groups: SlotGroup[] = groupSlots(slots).map((g) => ({ label: g.label, items: g.items.map((s) => ({ iso: s.start.toISOString(), label: formatTime(s.start) })) }));
  const dayHref = (d: string) => withP(`/portal/appointments/${appt.id}/reschedule?date=${d}`, appt.patientId);

  return (
    <div>
      {header}

      <section aria-labelledby="days">
        <h2 id="days" className="mb-3 text-base font-semibold">
          Pick a day
        </h2>
        <nav aria-label="Next 14 days" className="scrollbar-none -mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          <ul className="flex gap-2">
            {strip.map((d) => {
              const date = new Date(`${d.dateStr}T06:30:00.000Z`);
              const active = d.dateStr === selected;
              const none = d.count === 0;
              return (
                <li key={d.dateStr}>
                  <Link
                    href={dayHref(d.dateStr)}
                    scroll={false}
                    aria-current={active ? "date" : undefined}
                    aria-label={`${formatDateStr(d.dateStr, true)}, ${none ? "fully booked" : `${d.count} times free`}`}
                    className={cn(
                      "flex w-[4.25rem] flex-col items-center rounded-t-full rounded-b-2xl pt-3 pb-2.5 text-center ring-1 transition-colors",
                      active ? "bg-peacock text-white ring-peacock" : none ? "bg-mist-2 text-muted ring-line" : "bg-white text-ink ring-line hover:ring-peacock/40",
                    )}
                  >
                    <span className="text-xs opacity-80">{wd.format(date)}</span>
                    <span className="font-display text-xl leading-tight font-semibold">{dayNum.format(date)}</span>
                    <span className={cn("mt-0.5 text-[0.68rem]", active ? "text-white/80" : none ? "" : "text-success")}>{none ? "Full" : `${d.count} free`}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </section>

      <section aria-labelledby="times" className="mt-8">
        <h2 id="times" className="mb-4 text-base font-semibold">
          {selected ? `Times on ${formatDateStr(selected, true)}` : "Times"}
        </h2>
        {groups.length ? (
          <ReschedulePicker appointmentId={appt.id} groups={groups} dayLabel={selected ? formatDateStr(selected) : ""} />
        ) : (
          <EmptyState icon={<CalendarX2 className="size-8" />} title="No free times on this day">
            Try another day above, or call {settings.phone} and we&apos;ll do our best to fit you in.
          </EmptyState>
        )}
        <p className="mt-6 text-sm text-muted">Picking a time moves your visit straight away. We&apos;ll send the new details by SMS.</p>
      </section>
    </div>
  );
}
