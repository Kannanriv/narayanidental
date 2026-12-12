import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClipboardPlus, ExternalLink, Phone, ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { MedicalAlerts, Notice, Section } from "@/components/dashboard/clinical/bits";
import { AllocateForm, NotesForm, RescheduleForm, StatusActions } from "@/components/dashboard/clinical/appointment-panels";
import { LinkButton } from "@/components/ui/button";
import { APPOINTMENT_STATUS, INVOICE_STATUS, StatusBadge } from "@/components/ui/badge";
import { Avatar, DetailRow } from "@/components/ui/misc";
import { formatDateLong, formatDateTime, formatTime, istDateStr, relativeDays } from "@/lib/time";
import { cn, formatPaise, fullName } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { medicalAlerts } from "@/server/clinical/alerts";
import { ageGender, doctorLabel, SOURCE_LABEL } from "@/server/clinical/format";
import { getChairs, getDoctorsLite } from "@/server/clinical/queries";
import { getAppointment } from "@/server/dashboard/queries";

export const metadata: Metadata = { title: "Appointment" };

const FLOW = ["REQUESTED", "CONFIRMED", "CHECKED_IN", "IN_PROGRESS", "COMPLETED"] as const;

export default async function AppointmentDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> }) {
  const user = await requireStaff("appointments");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [a, doctors, chairs] = await Promise.all([getAppointment(id), getDoctorsLite(), getChairs()]);
  if (!a) notFound();

  const p = a.patient;
  const clinical = can(user.role, "clinical");
  const billing = can(user.role, "billing");
  const alerts = medicalAlerts(p.medicalHistory);
  const closed = ["COMPLETED", "CANCELLED", "NO_SHOW"].includes(a.status);
  const today = istDateStr();
  const doctorOpts = doctors.map((d) => ({ id: d.id, label: doctorLabel(d) }));
  const stepIndex = FLOW.indexOf(a.status as (typeof FLOW)[number]);
  const hasVisit = a.visit && !a.visit.deletedAt;

  return (
    <>
      <PageHeader
        back={{ href: `/admin/appointments?date=${istDateStr(a.startAt)}`, label: "Appointments" }}
        title={
          <span className="inline-flex flex-wrap items-center gap-3">
            {a.service?.name ?? "Consultation"}
            <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />
          </span>
        }
        description={
          <span className="tabular">
            {formatDateLong(a.startAt)}, {formatTime(a.startAt)} to {formatTime(a.endAt)} ({relativeDays(a.startAt)}). Ref {a.code}
          </span>
        }
      />
      {sp.created && <Notice>Appointment booked{a.tokenNumber ? `. Token ${a.tokenNumber} issued.` : "."}</Notice>}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-5">
          {/* Status + actions */}
          <Section title="Progress">
            <div className="space-y-4 px-5 py-4">
              {stepIndex >= 0 ? (
                <ol className="flex flex-wrap items-center gap-x-1 gap-y-2 text-xs" aria-label="Appointment progress">
                  {FLOW.map((s, i) => (
                    <li key={s} className="flex items-center gap-1" aria-current={i === stepIndex ? "step" : undefined}>
                      <span
                        className={cn(
                          "inline-flex h-7 items-center rounded-full px-2.5 font-medium",
                          i < stepIndex && "bg-mist text-peacock",
                          i === stepIndex && "bg-ink text-white",
                          i > stepIndex && "text-muted ring-1 ring-line",
                        )}
                      >
                        {APPOINTMENT_STATUS[s].label}
                        {s === "CHECKED_IN" && a.tokenNumber ? <span className="ml-1 tabular">#{a.tokenNumber}</span> : null}
                      </span>
                      {i < FLOW.length - 1 && <span aria-hidden className={cn("h-px w-4", i < stepIndex ? "bg-peacock/40" : "bg-line")} />}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted">
                  {a.status === "CANCELLED" ? `Cancelled${a.cancelReason ? `: ${a.cancelReason}` : "."}` : "The patient did not arrive for this appointment."}
                </p>
              )}
              <StatusActions id={a.id} status={a.status} hasDoctor={!!a.doctorId} />
            </div>
          </Section>

          <Section title="Details">
            <dl className="divide-y divide-line/70 px-5 py-2">
              <DetailRow label="When">
                <span className="tabular">{formatDateTime(a.startAt)} to {formatTime(a.endAt)}</span>
              </DetailRow>
              <DetailRow label="Treatment">{a.service?.name ?? "Consultation"}</DetailRow>
              <DetailRow label="Doctor">
                {a.doctor ? (
                  <span className="inline-flex items-center gap-2">
                    <span aria-hidden className="size-2.5 rounded-full" style={{ background: a.doctor.color }} />
                    {doctorLabel(a.doctor)}
                  </span>
                ) : (
                  <span className="text-warning">Not allocated</span>
                )}
              </DetailRow>
              <DetailRow label="Chair">{a.chair?.name ?? <span className="text-muted">Not allocated</span>}</DetailRow>
              <DetailRow label="Booked via">
                {SOURCE_LABEL[a.source]}, {formatDateTime(a.createdAt)}
              </DetailRow>
              {a.tokenNumber && (
                <DetailRow label="Queue token">
                  <span className="font-semibold tabular">{a.tokenNumber}</span>
                  {a.checkedInAt && <span className="text-muted">, checked in at {formatTime(a.checkedInAt)}</span>}
                </DetailRow>
              )}
              {a.completedAt && <DetailRow label="Completed">{formatDateTime(a.completedAt)}</DetailRow>}
              <DetailRow label="Reason">{a.reason}</DetailRow>
            </dl>
          </Section>

          <Section title="Desk notes" description="Staff only. Not shared with the patient.">
            <div className="px-5 py-4">
              <NotesForm id={a.id} notes={a.notes} />
            </div>
          </Section>
        </div>

        <aside className="space-y-5">
          <Section title="Patient">
            <div className="space-y-3 px-5 py-4">
              <div className="flex items-center gap-3">
                <Avatar name={fullName(p)} size={44} />
                <div className="min-w-0">
                  <Link href={`/admin/patients/${p.id}`} className="block truncate font-semibold text-ink hover:text-peacock">
                    {fullName(p)}
                  </Link>
                  <p className="text-sm text-muted tabular">
                    {p.patientCode}, {ageGender(p)}
                  </p>
                </div>
              </div>
              <a href={`tel:+91${p.phone}`} className="inline-flex items-center gap-2 text-sm text-ink tabular hover:text-peacock">
                <Phone className="size-4 text-muted" aria-hidden />
                +91 {p.phone}
              </a>
              <MedicalAlerts alerts={alerts} emptyText={p.medicalHistory ? "No medical alerts recorded." : "Medical history not recorded yet."} />
              <div className="flex flex-wrap gap-2 pt-1">
                <LinkButton href={`/admin/patients/${p.id}`} size="sm" variant="secondary">
                  <ExternalLink className="size-4" aria-hidden />
                  Open patient
                </LinkButton>
                {clinical &&
                  (hasVisit ? (
                    <LinkButton href={`/admin/patients/${p.id}?tab=visits&edit=${a.visit!.id}`} size="sm" variant="secondary">
                      <ClipboardPlus className="size-4" aria-hidden />
                      View visit notes
                    </LinkButton>
                  ) : (
                    <LinkButton href={`/admin/patients/${p.id}?tab=visits&appointmentId=${a.id}#record-visit`} size="sm" variant={a.status === "IN_PROGRESS" ? "primary" : "secondary"}>
                      <ClipboardPlus className="size-4" aria-hidden />
                      Record visit
                    </LinkButton>
                  ))}
                {billing && a.status !== "CANCELLED" && (
                  <LinkButton href={`/admin/billing/new?appointmentId=${a.id}`} size="sm" variant={a.status === "COMPLETED" && !a.invoices.length ? "primary" : "secondary"}>
                    <ReceiptText className="size-4" aria-hidden />
                    Create invoice
                  </LinkButton>
                )}
              </div>
              {billing && a.invoices.length > 0 && (
                <ul className="divide-y divide-line rounded-xl border border-line text-sm">
                  {a.invoices.map((inv) => (
                    <li key={inv.id} className="flex items-center justify-between gap-2 px-3 py-2">
                      <Link href={`/admin/billing/${inv.id}`} className="font-medium text-ink tabular hover:text-peacock">
                        {inv.number}
                      </Link>
                      <span className="flex items-center gap-2 tabular">
                        {formatPaise(inv.total)}
                        <StatusBadge map={INVOICE_STATUS} status={inv.status} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Section>

          {!closed && (
            <>
              <Section title="Allocate">
                <div className="px-5 py-4">
                  <AllocateForm id={a.id} doctorId={a.doctorId} chairId={a.chairId} doctors={doctorOpts} chairs={chairs.map((c) => ({ id: c.id, label: c.name }))} />
                </div>
              </Section>
              {a.status !== "IN_PROGRESS" && (
                <Section title="Reschedule">
                  <div className="px-5 py-4">
                    <RescheduleForm id={a.id} serviceId={a.serviceId} doctorId={a.doctorId} doctors={doctorOpts} today={today} currentDate={istDateStr(a.startAt)} />
                  </div>
                </Section>
              )}
            </>
          )}
        </aside>
      </div>
    </>
  );
}
