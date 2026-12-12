import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CalendarPlus, ClipboardPlus, Phone, Trash2 } from "lucide-react";
import { ClinicalLocked, LinkTabs, MedicalAlerts, Notice, Skeleton } from "@/components/dashboard/clinical/bits";
import { ConfirmButton } from "@/components/dashboard/clinical/confirm-button";
import { EditPatientForm, MedicalHistoryForm } from "@/components/dashboard/clinical/patient-form";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { formatDate, istDateStr } from "@/lib/time";
import { fullName } from "@/lib/utils";
import { can } from "@/server/auth/permissions";
import { requireStaff } from "@/server/auth/session";
import { deletePatientAction } from "@/server/clinical/actions";
import { medicalAlerts } from "@/server/clinical/alerts";
import { ageGender } from "@/server/clinical/format";
import { getPatient } from "@/server/clinical/queries";
import { BLOOD_GROUPS, CONDITIONS, RELATIONS } from "@/server/patients/service";
import { ChartTab } from "./_tabs/chart";
import { DocumentsTab } from "./_tabs/documents";
import { InvoicesTab } from "./_tabs/invoices";
import { OverviewTab } from "./_tabs/overview";
import { PlansTab } from "./_tabs/plans";
import { PrescriptionsTab } from "./_tabs/prescriptions";
import { VisitsTab } from "./_tabs/visits";

export const metadata: Metadata = { title: "Patient" };

const LISTS = { conditions: CONDITIONS, bloodGroups: BLOOD_GROUPS, relations: RELATIONS };
const CLINICAL_TABS = new Set(["visits", "chart", "plans", "prescriptions"]);

type SP = Promise<Record<string, string | undefined>>;

export default async function PatientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: SP }) {
  const user = await requireStaff("patients");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const patient = await getPatient(id);
  if (!patient) notFound();

  const clinical = can(user.role, "clinical");
  const billing = can(user.role, "billing");
  const appointments = can(user.role, "appointments");
  const name = fullName(patient);
  const alerts = medicalAlerts(patient.medicalHistory);
  const base = `/admin/patients/${id}`;

  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "history", label: "Medical history" },
    ...(clinical
      ? [
          { key: "visits", label: "Visits" },
          { key: "chart", label: "Dental chart" },
          { key: "plans", label: "Treatment plans" },
          { key: "prescriptions", label: "Prescriptions" },
        ]
      : []),
    { key: "documents", label: "Documents" },
    ...(billing ? [{ key: "invoices", label: "Invoices" }] : []),
    { key: "edit", label: "Edit profile" },
  ].map((t) => ({ ...t, href: t.key === "overview" ? base : `${base}?tab=${t.key}` }));
  const requested = sp.tab ?? "overview";
  const tab = tabs.some((t) => t.key === requested) || CLINICAL_TABS.has(requested) ? requested : "overview";
  const mh = patient.medicalHistory;

  return (
    <>
      <header className="mb-5 rounded-[var(--radius-card)] border border-line bg-white px-5 py-5 shadow-soft">
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <Avatar name={name} size={56} className="rounded-[999px_999px_14px_14px] text-lg" />
            <div className="min-w-0">
              <h1 className="flex flex-wrap items-center gap-2 text-2xl font-semibold tracking-tight">
                {name}
                {!patient.registrationComplete && <Badge tone="marigold">Registration incomplete</Badge>}
              </h1>
              <dl className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
                <div className="flex gap-1.5">
                  <dt className="sr-only">Patient code</dt>
                  <dd className="font-medium text-ink tabular">{patient.patientCode}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="sr-only">Age and gender</dt>
                  <dd>{ageGender(patient)}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="sr-only">Mobile</dt>
                  <dd>
                    <a href={`tel:+91${patient.phone}`} className="inline-flex items-center gap-1 tabular hover:text-peacock">
                      <Phone className="size-3.5 text-muted" aria-hidden />
                      {patient.phone}
                    </a>
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-muted">Blood group</dt>
                  <dd className="font-medium text-ink">{patient.bloodGroup ?? "Unknown"}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-muted">Since</dt>
                  <dd className="tabular">{formatDate(patient.createdAt)}</dd>
                </div>
              </dl>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {appointments && (
              <LinkButton href={`/admin/appointments/new?patientId=${id}`} size="sm" variant="secondary">
                <CalendarPlus className="size-4" aria-hidden />
                Book appointment
              </LinkButton>
            )}
            {clinical && (
              <LinkButton href={`${base}?tab=visits&new=1#record-visit`} size="sm" scroll={false}>
                <ClipboardPlus className="size-4" aria-hidden />
                Record visit
              </LinkButton>
            )}
            {user.role === "ADMIN" && (
              <form action={deletePatientAction}>
                <input type="hidden" name="patientId" value={id} />
                <ConfirmButton
                  iconOnly
                  label="Archive patient"
                  icon={<Trash2 className="size-4" aria-hidden />}
                  title={`Archive ${name}?`}
                  body="The patient disappears from search and lists. Visits, invoices and the audit trail are kept and can be restored from the database."
                  confirmLabel="Archive patient"
                />
              </form>
            )}
          </div>
        </div>
        <div className="mt-4">
          <MedicalAlerts alerts={alerts} emptyText={mh ? "No medical alerts recorded." : "Medical history not taken yet. Record it before treatment."} />
        </div>
      </header>

      <LinkTabs label="Patient record" current={tab} tabs={tabs} />

      <div className="mt-5">
        {sp.saved && <Notice>{sp.saved === "visit" ? "Visit saved." : sp.saved === "plan" ? "Treatment plan saved." : "Prescription saved."}</Notice>}
        {CLINICAL_TABS.has(tab) && !clinical ? (
          <ClinicalLocked />
        ) : (
          <Suspense key={tab} fallback={<TabSkeleton />}>
            {tab === "overview" && <OverviewTab patient={patient} clinical={clinical} billing={billing} />}
            {tab === "history" && (
              <MedicalHistoryForm
                patientId={id}
                lists={LISTS}
                h={
                  mh
                    ? {
                        conditions: mh.conditions,
                        allergies: mh.allergies,
                        medications: mh.medications,
                        pastDentalHistory: mh.pastDentalHistory,
                        pregnant: mh.pregnant,
                        smoker: mh.smoker,
                        alcohol: mh.alcohol,
                        bleedingDisorder: mh.bleedingDisorder,
                        consentSigned: mh.consentSigned,
                        consentName: mh.consentName,
                      }
                    : {}
                }
              />
            )}
            {tab === "visits" && <VisitsTab patientId={id} user={user} sp={sp} />}
            {tab === "chart" && <ChartTab patientId={id} dob={patient.dob} />}
            {tab === "plans" && <PlansTab patientId={id} user={user} creating={sp.new === "1"} />}
            {tab === "prescriptions" && <PrescriptionsTab patientId={id} user={user} creating={sp.new === "1"} allergy={alerts.find((a) => a.label === "Allergy")?.detail ?? null} />}
            {tab === "documents" && <DocumentsTab patientId={id} />}
            {tab === "invoices" && billing && <InvoicesTab patientId={id} />}
            {tab === "edit" && (
              <EditPatientForm
                lists={LISTS}
                today={istDateStr()}
                d={{
                  id,
                  firstName: patient.firstName,
                  lastName: patient.lastName,
                  phone: patient.phone,
                  relation: patient.relation,
                  gender: patient.gender,
                  dob: patient.dob ? patient.dob.toISOString().slice(0, 10) : null,
                  email: patient.email,
                  bloodGroup: patient.bloodGroup,
                  address: patient.address,
                  city: patient.city,
                  pincode: patient.pincode,
                  occupation: patient.occupation,
                  emergencyName: patient.emergencyName,
                  emergencyPhone: patient.emergencyPhone,
                  referredBy: patient.referredBy,
                  notes: patient.notes,
                }}
              />
            )}
          </Suspense>
        )}
      </div>
    </>
  );
}

function TabSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-24 w-full rounded-[var(--radius-card)]" />
      <Skeleton className="h-24 w-full rounded-[var(--radius-card)]" />
    </div>
  );
}
