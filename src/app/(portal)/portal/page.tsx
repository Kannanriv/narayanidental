import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarClock,
  CalendarPlus,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  Navigation,
  Pill,
  Star,
  Stethoscope,
  UserPlus,
  Wallet,
} from "lucide-react";
import { PayButton } from "@/components/payments/pay-button";
import { CancelAppointmentButton } from "@/components/portal/cancel-appointment";
import { Notice, Progress, SectionHeading } from "@/components/portal/ui";
import { StatusBadge, APPOINTMENT_STATUS } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { db } from "@/lib/db";
import { formatDate, formatDateLong, formatTime, istMinutes, relativeDays } from "@/lib/time";
import { formatPaise } from "@/lib/utils";
import { balanceDue } from "@/server/billing/calc";
import { ACTIVE_STATUSES } from "@/server/appointments/service";
import { getPortalContext, param, withP, type SearchParamsInput } from "@/server/portal/context";
import { canChangeAppointment, OPEN_INVOICE_STATUSES } from "@/server/portal/rules";
import { fullAddress, getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Home" };

function greeting() {
  const m = istMinutes(new Date());
  if (m < 12 * 60) return "Good morning";
  if (m < 17 * 60) return "Good afternoon";
  return "Good evening";
}

export default async function PortalHome({ searchParams }: { searchParams: SearchParamsInput }) {
  const { patient, patients, searchParams: sp } = await getPortalContext(searchParams);
  const pid = patient.id;
  const link = (href: string) => withP(href, pid);
  const now = new Date();

  const [settings, nextAppt, openInvoices, plans, prescriptions, lastCompleted, lastReview] = await Promise.all([
    getSettings(),
    db.appointment.findFirst({
      where: { patientId: pid, status: { in: ACTIVE_STATUSES }, endAt: { gte: now } },
      orderBy: { startAt: "asc" },
      include: { doctor: { include: { user: { select: { name: true } } } }, service: { select: { name: true } } },
    }),
    db.invoice.findMany({ where: { patientId: pid, status: { in: [...OPEN_INVOICE_STATUSES] } }, orderBy: { issuedAt: "asc" } }),
    db.treatmentPlan.findMany({
      where: { patientId: pid, deletedAt: null, status: { in: ["ACCEPTED", "IN_PROGRESS"] } },
      include: { items: { orderBy: [{ sitting: "asc" }, { order: "asc" }] } },
      orderBy: { updatedAt: "desc" },
      take: 2,
    }),
    db.prescription.findMany({
      where: { patientId: pid, deletedAt: null },
      include: { items: { select: { medicine: true } }, doctor: { include: { user: { select: { name: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    db.appointment.findFirst({ where: { patientId: pid, status: "COMPLETED" }, orderBy: { startAt: "desc" }, select: { startAt: true, completedAt: true } }),
    db.review.findFirst({ where: { patientId: pid }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);

  const due = openInvoices.reduce((s, i) => s + balanceDue(i), 0);
  const firstDue = openInvoices.find((i) => balanceDue(i) > 0);
  const completedAt = lastCompleted ? (lastCompleted.completedAt ?? lastCompleted.startAt) : null;
  const askReview = !!completedAt && (!lastReview || lastReview.createdAt < completedAt);
  const isSelf = patient.relation === "Self";
  const accountHolder = patients.find((p) => p.relation === "Self") ?? patient;

  return (
    <div className="space-y-8">
      {param(sp, "welcome") && (
        <Notice>
          {isSelf ? "You're all set. Your details are saved and the clinic can see them before your visit." : `${patient.firstName} is added to your family. You can book visits for them any time.`}
        </Notice>
      )}

      <header>
        <p className="text-sm text-muted">{formatDateLong(now)}</p>
        <h1 className="mt-1 text-[1.9rem] leading-tight font-semibold md:text-[2.4rem]">
          {isSelf ? `${greeting()}, ${patient.firstName}` : `${patient.firstName}'s care`}
        </h1>
        {!isSelf && <p className="mt-1 text-[0.95rem] text-muted">You&apos;re viewing a family member on {accountHolder.firstName}&apos;s account.</p>}
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Next appointment: the signature arch date tile */}
        <section aria-labelledby="next-visit">
          {nextAppt ? (
            <div className="relative overflow-hidden rounded-[1.5rem] bg-peacock-700 p-5 text-white shadow-lift sm:p-7">
              <div className="flex gap-5 sm:gap-7">
                <div
                  className="arch flex w-[5.5rem] shrink-0 flex-col items-center justify-end bg-white pt-6 pb-3 text-center text-ink sm:w-28 sm:pt-8"
                  aria-hidden
                >
                  <span className="text-xs font-semibold text-peacock">{new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" }).format(nextAppt.startAt)}</span>
                  <span className="font-display text-[2.6rem] leading-none font-semibold sm:text-5xl">
                    {new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric" }).format(nextAppt.startAt)}
                  </span>
                  <span className="mt-1 text-xs text-muted">{new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" }).format(nextAppt.startAt)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id="next-visit" className="text-sm font-medium text-white/75">
                      Your next visit
                    </h2>
                    <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-xs font-semibold">{relativeDays(nextAppt.startAt)}</span>
                    {nextAppt.status === "REQUESTED" && <span className="rounded-full bg-marigold px-2.5 py-0.5 text-xs font-semibold text-ink">Awaiting confirmation</span>}
                  </div>
                  <p className="mt-2 font-display text-[1.6rem] leading-tight font-semibold text-white sm:text-3xl">{formatTime(nextAppt.startAt)}</p>
                  <p className="mt-1 text-[1.02rem] text-white/90">{nextAppt.service?.name ?? "Dental visit"}</p>
                  <ul className="mt-4 space-y-1.5 text-sm text-white/80">
                    {nextAppt.doctor && (
                      <li className="flex items-center gap-2">
                        <Stethoscope className="size-4 shrink-0" aria-hidden />
                        {nextAppt.doctor.title} {nextAppt.doctor.user.name}
                      </li>
                    )}
                    <li className="flex items-start gap-2">
                      <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                      <span>{fullAddress(settings)}</span>
                    </li>
                  </ul>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-2 border-t border-white/12 pt-5">
                {settings.mapLink && (
                  <a href={settings.mapLink} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-full bg-white px-3.5 text-sm font-semibold text-ink hover:bg-mist">
                    <Navigation className="size-4" aria-hidden />
                    Directions
                  </a>
                )}
                {canChangeAppointment(nextAppt) && (
                  <>
                    <LinkButton href={link(`/portal/appointments/${nextAppt.id}/reschedule`)} variant="outline-light" size="sm">
                      <CalendarClock className="size-4" aria-hidden />
                      Reschedule
                    </LinkButton>
                    <CancelAppointmentButton
                      appointmentId={nextAppt.id}
                      summary={`${nextAppt.service?.name ?? "Visit"} on ${formatDate(nextAppt.startAt)} at ${formatTime(nextAppt.startAt)}`}
                      variant="outline-light"
                    />
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start gap-5 rounded-[1.5rem] border border-line bg-white p-6 shadow-soft sm:flex-row sm:items-center sm:p-7">
              <div className="arch flex h-24 w-20 shrink-0 items-end justify-center bg-mist pb-4" aria-hidden>
                <CalendarPlus className="size-7 text-peacock" />
              </div>
              <div className="flex-1">
                <h2 id="next-visit" className="text-xl font-semibold">
                  No upcoming visits
                </h2>
                <p className="mt-1 text-sm text-muted">A check-up and cleaning every six months keeps small problems small. Pick a time that suits you.</p>
              </div>
              <LinkButton href={link("/portal/book")} variant="accent">
                Book a visit
              </LinkButton>
            </div>
          )}
        </section>

        {/* Balance */}
        <section aria-labelledby="balance">
          <Card className="h-full p-5 sm:p-6">
            <div className="flex items-center gap-2 text-sm text-muted">
              <Wallet className="size-4" aria-hidden />
              <h2 id="balance" className="font-sans text-sm font-medium tracking-normal text-muted">
                Balance
              </h2>
            </div>
            {due > 0 && firstDue ? (
              <>
                <p className="tabular mt-3 font-display text-[2.2rem] leading-none font-semibold text-ink">{formatPaise(due)}</p>
                <p className="mt-2 text-sm text-muted">
                  {openInvoices.length === 1 ? `Invoice ${firstDue.number}` : `Across ${openInvoices.length} invoices`}
                  {firstDue.dueDate ? `, due ${formatDate(firstDue.dueDate)}` : ""}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <PayButton invoiceId={firstDue.id} amountPaise={balanceDue(firstDue)} />
                  <Link href={link("/portal/invoices?status=due")} className="text-sm font-medium text-peacock underline-offset-4 hover:underline">
                    View bills
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="mt-3 font-display text-2xl font-semibold text-ink">You&apos;re all paid up</p>
                <p className="mt-2 text-sm text-muted">Receipts for past payments are in Bills.</p>
                <Link href={link("/portal/invoices")} className="mt-5 inline-flex text-sm font-medium text-peacock underline-offset-4 hover:underline">
                  See past bills
                </Link>
              </>
            )}
          </Card>
        </section>
      </div>

      {askReview && (
        <section aria-labelledby="review-ask" className="flex flex-col gap-4 rounded-[1.25rem] bg-marigold/12 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="flex gap-1" aria-hidden>
            {[0, 1, 2, 3, 4].map((i) => (
              <Star key={i} className="size-5 fill-marigold text-marigold" />
            ))}
          </div>
          <div className="flex-1">
            <h2 id="review-ask" className="text-lg font-semibold">
              How was your visit{completedAt ? ` on ${formatDate(completedAt)}` : ""}?
            </h2>
            <p className="text-sm text-ink-soft">A few words help other families in Hosur choose their dentist with confidence.</p>
          </div>
          <LinkButton href={link("/portal/review")} variant="secondary">
            Share your experience
          </LinkButton>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          {/* Treatment plans */}
          <section aria-labelledby="plans">
            <SectionHeading
              id="plans"
              title="Treatment in progress"
              action={
                <Link href={link("/portal/history")} className="text-sm font-medium text-peacock underline-offset-4 hover:underline">
                  Full history
                </Link>
              }
            />
            {plans.length ? (
              <ul className="space-y-3">
                {plans.map((plan) => {
                  const items = plan.items.filter((i) => i.status !== "SKIPPED");
                  const done = items.filter((i) => i.status === "DONE").length;
                  const nextItem = items.find((i) => i.status !== "DONE");
                  return (
                    <li key={plan.id}>
                      <Card className="p-5">
                        <div className="flex items-baseline justify-between gap-3">
                          <h3 className="text-base font-semibold">{plan.title}</h3>
                          <span className="tabular text-sm text-muted">
                            {done} of {items.length} steps
                          </span>
                        </div>
                        <Progress value={done} max={items.length} label={`${plan.title} progress`} className="mt-3" />
                        {nextItem && (
                          <p className="mt-3 text-sm text-ink-soft">
                            <span className="text-muted">Next: </span>
                            {nextItem.description}
                            {nextItem.tooth ? ` (tooth ${nextItem.tooth})` : ""}
                          </p>
                        )}
                      </Card>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-line px-5 py-6 text-sm text-muted">
                No treatment plan right now. If your dentist recommends a course of treatment, you&apos;ll see each step and your progress here.
              </p>
            )}
          </section>

          {/* Prescriptions */}
          <section aria-labelledby="rx">
            <SectionHeading
              id="rx"
              title="Recent prescriptions"
              action={
                prescriptions.length ? (
                  <Link href={link("/portal/prescriptions")} className="text-sm font-medium text-peacock underline-offset-4 hover:underline">
                    All prescriptions
                  </Link>
                ) : undefined
              }
            />
            {prescriptions.length ? (
              <Card className="divide-y divide-line">
                {prescriptions.map((rx) => (
                  <a
                    key={rx.id}
                    href={`/print/prescription/${rx.id}`}
                    target="_blank"
                    rel="noopener"
                    className="flex items-center gap-4 px-5 py-4 transition-colors first:rounded-t-[1rem] last:rounded-b-[1rem] hover:bg-mist-2"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-lagoon/10 text-lagoon">
                      <Pill className="size-5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">{rx.items.map((i) => i.medicine).join(", ") || "Advice only"}</span>
                      <span className="block text-xs text-muted">
                        {formatDate(rx.createdAt)}
                        {rx.doctor ? `, ${rx.doctor.title} ${rx.doctor.user.name}` : ""}
                      </span>
                    </span>
                    <span className="sr-only">Open PDF</span>
                    <ChevronRight className="size-4 text-muted" aria-hidden />
                  </a>
                ))}
              </Card>
            ) : (
              <p className="rounded-2xl border border-dashed border-line px-5 py-6 text-sm text-muted">Prescriptions from your visits will appear here, ready to download.</p>
            )}
          </section>
        </div>

        {/* Quick actions */}
        <section aria-labelledby="shortcuts">
          <SectionHeading id="shortcuts" title="Shortcuts" />
          <Card className="divide-y divide-line">
            {[
              { href: "/portal/book", label: "Book a visit", hint: "See open times this week", icon: CalendarPlus },
              { href: "/portal/appointments", label: "Your appointments", hint: "Reschedule or cancel", icon: Clock },
              { href: "/portal/documents", label: "X-rays and reports", hint: "Shared by your dentist", icon: FileText },
              { href: "/portal/register?new=1", label: "Add a family member", hint: "Manage everyone from one number", icon: UserPlus, raw: true },
            ].map((a) => (
              <Link
                key={a.href}
                href={a.raw ? a.href : link(a.href)}
                className="flex items-center gap-4 px-5 py-4 transition-colors first:rounded-t-[1rem] last:rounded-b-[1rem] hover:bg-mist-2"
              >
                <a.icon className="size-5 shrink-0 text-peacock" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{a.label}</span>
                  <span className="block text-xs text-muted">{a.hint}</span>
                </span>
                <ChevronRight className="size-4 text-muted" aria-hidden />
              </Link>
            ))}
          </Card>
          {nextAppt && (
            <p className="mt-4 flex items-center gap-2 text-sm text-muted">
              Next visit status: <StatusBadge map={APPOINTMENT_STATUS} status={nextAppt.status} />
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
