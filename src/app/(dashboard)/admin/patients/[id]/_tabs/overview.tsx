import Link from "next/link";
import { db } from "@/lib/db";
import { Section } from "@/components/dashboard/clinical/bits";
import { APPOINTMENT_STATUS, StatusBadge } from "@/components/ui/badge";
import { DetailRow } from "@/components/ui/misc";
import { formatDate, formatDateTime, relativeDays } from "@/lib/time";
import { formatPaise } from "@/lib/utils";
import { doctorLabel, planProgress } from "@/server/clinical/format";
import { getPatientAppointments, patientBalance, type PatientWithHistory } from "@/server/clinical/queries";

export async function OverviewTab({ patient, clinical, billing }: { patient: PatientWithHistory; clinical: boolean; billing: boolean }) {
  const base = `/admin/patients/${patient.id}`;
  const now = new Date();
  const [appts, balance, lastVisit, plans, family] = await Promise.all([
    getPatientAppointments(patient.id, 12),
    billing ? patientBalance(patient.id) : null,
    clinical ? db.visit.findFirst({ where: { patientId: patient.id, deletedAt: null }, orderBy: { date: "desc" }, include: { doctor: { include: { user: { select: { name: true } } } } } }) : null,
    clinical
      ? db.treatmentPlan.findMany({ where: { patientId: patient.id, deletedAt: null, status: { in: ["PROPOSED", "ACCEPTED", "IN_PROGRESS"] } }, include: { items: { select: { status: true, cost: true } } }, take: 3 })
      : [],
    patient.accountId
      ? db.patient.findMany({ where: { accountId: patient.accountId, deletedAt: null, id: { not: patient.id } }, select: { id: true, firstName: true, lastName: true, relation: true }, take: 6 })
      : [],
  ]);
  const upcoming = appts.filter((a) => a.startAt >= now && ["REQUESTED", "CONFIRMED", "CHECKED_IN"].includes(a.status)).reverse();
  const past = appts.filter((a) => !upcoming.includes(a));

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <Section title="Appointments" actions={<Link href={`/admin/appointments/new?patientId=${patient.id}`} className="text-sm font-medium text-peacock hover:underline">Book</Link>}>
          {appts.length === 0 ? (
            <p className="px-5 py-6 text-sm text-muted">No appointments yet.</p>
          ) : (
            <ul className="divide-y divide-line/70">
              {[...upcoming, ...past].map((a) => (
                <li key={a.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                  <span aria-hidden className="h-8 w-[3px] shrink-0 rounded-full" style={{ background: a.doctor?.color ?? "#dbe5e2" }} />
                  <Link href={`/admin/appointments/${a.id}`} className="min-w-0 flex-1 hover:text-peacock">
                    <span className="block font-medium text-ink tabular">
                      {formatDateTime(a.startAt)}
                      {upcoming.includes(a) && <span className="ml-2 text-xs font-normal text-peacock">{relativeDays(a.startAt)}</span>}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {a.service?.name ?? "Consultation"}
                      {a.doctor ? `, ${doctorLabel(a.doctor)}` : ""}
                    </span>
                  </Link>
                  <StatusBadge map={APPOINTMENT_STATUS} status={a.status} />
                </li>
              ))}
            </ul>
          )}
        </Section>

        {clinical && (
          <Section title="Last visit" actions={<Link href={`${base}?tab=visits`} className="text-sm font-medium text-peacock hover:underline">All visits</Link>}>
            {lastVisit ? (
              <dl className="divide-y divide-line/70 px-5 py-2">
                <DetailRow label="Date">
                  {formatDate(lastVisit.date)}
                  {lastVisit.doctor && <span className="text-muted">, {doctorLabel(lastVisit.doctor)}</span>}
                </DetailRow>
                {lastVisit.diagnosis && <DetailRow label="Diagnosis">{lastVisit.diagnosis}</DetailRow>}
                {lastVisit.treatmentDone && <DetailRow label="Treatment">{lastVisit.treatmentDone}</DetailRow>}
                {lastVisit.nextVisitNote && <DetailRow label="Next visit">{lastVisit.nextVisitNote}{lastVisit.followUpDate ? `, ${formatDate(lastVisit.followUpDate)}` : ""}</DetailRow>}
              </dl>
            ) : (
              <p className="px-5 py-6 text-sm text-muted">No visits recorded yet.</p>
            )}
          </Section>
        )}
      </div>

      <div className="space-y-5">
        {billing && (
          <Section title="Account">
            <div className="flex items-end justify-between gap-3 px-5 py-4">
              <div>
                <p className="text-sm text-muted">Balance due</p>
                <p className={`font-display text-2xl font-semibold tabular ${balance ? "text-danger" : "text-ink"}`}>{formatPaise(balance ?? 0)}</p>
              </div>
              <Link href={`${base}?tab=invoices`} className="text-sm font-medium text-peacock hover:underline">
                Invoices
              </Link>
            </div>
          </Section>
        )}
        {clinical && plans.length > 0 && (
          <Section title="Active treatment plans">
            <ul className="divide-y divide-line/70">
              {plans.map((p) => {
                const pr = planProgress(p.items);
                return (
                  <li key={p.id} className="px-5 py-3">
                    <Link href={`${base}?tab=plans`} className="flex items-center justify-between gap-3 text-sm hover:text-peacock">
                      <span className="truncate font-medium text-ink">{p.title}</span>
                      <span className="shrink-0 text-xs text-muted tabular">
                        {pr.done}/{pr.total}
                      </span>
                    </Link>
                    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-mist">
                      <div className="h-full bg-success" style={{ width: `${pr.pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </Section>
        )}
        <Section title="Details">
          <dl className="divide-y divide-line/70 px-5 py-2">
            <DetailRow label="Address">{[patient.address, patient.city, patient.pincode].filter(Boolean).join(", ") || null}</DetailRow>
            <DetailRow label="Email">{patient.email}</DetailRow>
            <DetailRow label="Emergency contact">{patient.emergencyName ? `${patient.emergencyName}${patient.emergencyPhone ? `, ${patient.emergencyPhone}` : ""}` : null}</DetailRow>
            <DetailRow label="Referred by">{patient.referredBy}</DetailRow>
            <DetailRow label="Consent">{patient.medicalHistory?.consentSigned ? `Signed by ${patient.medicalHistory.consentName ?? "patient"}${patient.medicalHistory.consentAt ? `, ${formatDate(patient.medicalHistory.consentAt)}` : ""}` : <span className="text-warning">Not signed</span>}</DetailRow>
            {family.length > 0 && (
              <DetailRow label="Family on this number">
                <span className="flex flex-wrap gap-x-3 gap-y-1">
                  {family.map((f) => (
                    <Link key={f.id} href={`/admin/patients/${f.id}`} className="text-peacock hover:underline">
                      {f.firstName} {f.lastName} <span className="text-muted">({f.relation})</span>
                    </Link>
                  ))}
                </span>
              </DetailRow>
            )}
          </dl>
          {patient.notes && <p className="border-t border-line px-5 py-3 text-sm text-ink-soft">{patient.notes}</p>}
        </Section>
      </div>
    </div>
  );
}
