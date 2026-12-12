import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { CalendarClock, CalendarPlus, Phone, Stethoscope } from "lucide-react";
import { CancelAppointmentButton } from "@/components/portal/cancel-appointment";
import { Notice, PageHeading, Segmented } from "@/components/portal/ui";
import { APPOINTMENT_STATUS, StatusBadge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, formatTime } from "@/lib/time";
import { cn } from "@/lib/utils";
import { ACTIVE_STATUSES } from "@/server/appointments/service";
import { getPortalContext, param, withP, type SearchParamsInput } from "@/server/portal/context";
import { canChangeAppointment } from "@/server/portal/rules";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Appointments" };

const PAGE_SIZE = 20;
const dayFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric" });
const monFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" });
const wdFmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });

export default async function AppointmentsPage({ searchParams }: { searchParams: SearchParamsInput }) {
  const { patient, searchParams: sp } = await getPortalContext(searchParams);
  const tab = param(sp, "tab") === "past" ? "past" : "upcoming";
  const page = Math.max(1, Number(param(sp, "page")) || 1);
  const now = new Date();

  const upcomingWhere: Prisma.AppointmentWhereInput = { patientId: patient.id, status: { in: ACTIVE_STATUSES }, endAt: { gte: now } };
  const pastWhere: Prisma.AppointmentWhereInput = { patientId: patient.id, NOT: upcomingWhere };
  const where = tab === "upcoming" ? upcomingWhere : pastWhere;

  const [settings, items, upcomingCount, pastCount, rescheduled] = await Promise.all([
    getSettings(),
    db.appointment.findMany({
      where,
      orderBy: { startAt: tab === "upcoming" ? "asc" : "desc" },
      include: { doctor: { include: { user: { select: { name: true } } } }, service: { select: { name: true } } },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    db.appointment.count({ where: upcomingWhere }),
    db.appointment.count({ where: pastWhere }),
    param(sp, "rescheduled")
      ? db.appointment.findFirst({ where: { id: param(sp, "rescheduled"), patientId: patient.id }, select: { startAt: true } })
      : Promise.resolve(null),
  ]);
  const total = tab === "upcoming" ? upcomingCount : pastCount;
  const link = (href: string) => withP(href, patient.id);
  const tel = `tel:${settings.phone.replace(/\s/g, "")}`;

  return (
    <div>
      <PageHeading
        title="Appointments"
        description={`Visits for ${patient.firstName}. You can move or cancel a visit online up to 2 hours before it starts.`}
        actions={
          <LinkButton href={link("/portal/book")} variant="accent">
            <CalendarPlus className="size-4" aria-hidden />
            Book a visit
          </LinkButton>
        }
      />

      {rescheduled && <Notice>Your visit is moved to {formatDateTime(rescheduled.startAt)}. We&apos;ve sent you the new details.</Notice>}

      <Segmented
        label="Appointment lists"
        items={[
          { href: link("/portal/appointments"), label: "Upcoming", active: tab === "upcoming", count: upcomingCount },
          { href: link("/portal/appointments?tab=past"), label: "Past", active: tab === "past", count: pastCount },
        ]}
      />

      {items.length === 0 ? (
        tab === "upcoming" ? (
          <EmptyState
            icon={<CalendarPlus className="size-8" />}
            title="No upcoming visits"
            action={
              <LinkButton href={link("/portal/book")} variant="accent">
                Book a visit
              </LinkButton>
            }
          >
            Pick a time that suits you. Most check-ups take about 30 minutes.
          </EmptyState>
        ) : (
          <EmptyState icon={<CalendarClock className="size-8" />} title="No past visits yet">
            After your first visit, you&apos;ll find every appointment here.
          </EmptyState>
        )
      ) : (
        <ul className="space-y-3">
          {items.map((a) => {
            const changeable = tab === "upcoming" && canChangeAppointment(a, now.getTime());
            const muted = a.status === "CANCELLED" || a.status === "NO_SHOW";
            return (
              <li key={a.id}>
                <article className={cn("flex gap-4 rounded-[1rem] border border-line bg-white p-4 shadow-soft sm:gap-5 sm:p-5", muted && "bg-white/60 shadow-none")}>
                  <div
                    className={cn(
                      "flex w-16 shrink-0 flex-col items-center justify-center rounded-t-full rounded-b-xl pt-3 pb-2 text-center",
                      tab === "upcoming" ? "bg-peacock text-white" : "bg-mist text-ink",
                    )}
                    aria-hidden
                  >
                    <span className="text-[0.7rem] font-semibold opacity-80">{monFmt.format(a.startAt)}</span>
                    <span className="font-display text-2xl leading-none font-semibold">{dayFmt.format(a.startAt)}</span>
                    <span className="mt-0.5 text-[0.7rem] opacity-80">{wdFmt.format(a.startAt)}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h2 className={cn("text-base font-semibold", muted && "text-ink-soft line-through decoration-muted/50")}>{a.service?.name ?? "Dental visit"}</h2>
                        <p className="text-sm text-ink-soft">
                          <span className="sr-only">{formatDate(a.startAt)}, </span>
                          <span className="tabular">{formatTime(a.startAt)}</span>
                          {a.doctor && (
                            <span className="text-muted">
                              {" "}
                              with {a.doctor.title} {a.doctor.user.name}
                            </span>
                          )}
                        </p>
                      </div>
                      <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted">Ref {a.code}</p>
                    {a.status === "CANCELLED" && a.cancelReason && <p className="mt-2 text-sm text-muted">Reason: {a.cancelReason}</p>}

                    {tab === "upcoming" && (
                      <div className="mt-4 flex flex-wrap items-center gap-2">
                        {changeable ? (
                          <>
                            <LinkButton href={link(`/portal/appointments/${a.id}/reschedule`)} variant="secondary" size="sm">
                              <CalendarClock className="size-4" aria-hidden />
                              Reschedule
                            </LinkButton>
                            <CancelAppointmentButton appointmentId={a.id} summary={`${a.service?.name ?? "Visit"} on ${formatDate(a.startAt)} at ${formatTime(a.startAt)}`} />
                          </>
                        ) : (
                          <a href={tel} className="inline-flex items-center gap-1.5 text-sm font-medium text-peacock underline-offset-4 hover:underline">
                            <Phone className="size-4" aria-hidden />
                            Need to change this? Call {settings.phone}
                          </a>
                        )}
                      </div>
                    )}
                    {tab === "past" && a.status === "COMPLETED" && (
                      <Link href={link("/portal/history")} className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-peacock underline-offset-4 hover:underline">
                        <Stethoscope className="size-4" aria-hidden />
                        See visit notes
                      </Link>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {total > PAGE_SIZE && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
          {page > 1 ? (
            <Link href={link(`/portal/appointments?tab=${tab}&page=${page - 1}`)} className="font-medium text-peacock hover:underline">
              Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-muted">
            Page {page} of {Math.ceil(total / PAGE_SIZE)}
          </span>
          {page * PAGE_SIZE < total ? (
            <Link href={link(`/portal/appointments?tab=${tab}&page=${page + 1}`)} className="font-medium text-peacock hover:underline">
              Older
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
