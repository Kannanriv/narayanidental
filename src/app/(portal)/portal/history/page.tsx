import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList, FileText, Pill } from "lucide-react";
import { ToothMap } from "@/components/portal/tooth-map";
import { PageHeading, Progress, SectionHeading } from "@/components/portal/ui";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDate, formatDateLong } from "@/lib/time";
import { formatPaise } from "@/lib/utils";
import { getPortalContext, param, withP, type SearchParamsInput } from "@/server/portal/context";
import { fileUrl } from "@/server/storage";

export const metadata: Metadata = { title: "Treatment history" };

const PAGE_SIZE = 20;

const PLAN_STATUS: Record<string, { label: string; tone: BadgeTone }> = {
  PROPOSED: { label: "Proposed", tone: "marigold" },
  ACCEPTED: { label: "Accepted", tone: "peacock" },
  IN_PROGRESS: { label: "In progress", tone: "info" },
  COMPLETED: { label: "Completed", tone: "success" },
  CANCELLED: { label: "Cancelled", tone: "neutral" },
};

const ITEM_STATUS: Record<string, string> = { PENDING: "To do", SCHEDULED: "Booked", DONE: "Done", SKIPPED: "Skipped" };

export default async function HistoryPage({ searchParams }: { searchParams: SearchParamsInput }) {
  const { patient, searchParams: sp } = await getPortalContext(searchParams);
  const page = Math.max(1, Number(param(sp, "page")) || 1);
  const link = (href: string) => withP(href, patient.id);

  const [visits, visitCount, toothRecords, plans] = await Promise.all([
    db.visit.findMany({
      where: { patientId: patient.id, deletedAt: null },
      orderBy: { date: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: {
        doctor: { include: { user: { select: { name: true } } } },
        appointment: { select: { service: { select: { name: true } } } },
        prescriptions: { where: { deletedAt: null }, select: { id: true, code: true, items: { select: { medicine: true } } } },
        documents: { where: { deletedAt: null, sharedWithPatient: true }, select: { id: true, title: true, fileId: true, type: true } },
        toothRecords: { where: { deletedAt: null }, select: { tooth: true, condition: true, procedure: true } },
      },
    }),
    db.visit.count({ where: { patientId: patient.id, deletedAt: null } }),
    db.toothRecord.findMany({ where: { patientId: patient.id, deletedAt: null }, select: { tooth: true, condition: true, procedure: true, createdAt: true } }),
    db.treatmentPlan.findMany({
      where: { patientId: patient.id, deletedAt: null, status: { not: "CANCELLED" } },
      orderBy: { createdAt: "desc" },
      include: { items: { orderBy: [{ sitting: "asc" }, { order: "asc" }] }, doctor: { include: { user: { select: { name: true } } } } },
    }),
  ]);

  return (
    <div>
      <PageHeading title="Treatment history" description={`Every visit, diagnosis and procedure for ${patient.firstName}, newest first.`} />

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <aside className="space-y-8 lg:order-2">
          <section aria-labelledby="chart">
            <SectionHeading id="chart" title="Your teeth at a glance" />
            <Card className="p-4 sm:p-5">
              <ToothMap records={toothRecords} />
            </Card>
          </section>

          <section aria-labelledby="plans">
            <SectionHeading id="plans" title="Treatment plans" />
            {plans.length ? (
              <ul className="space-y-3">
                {plans.map((plan) => {
                  const items = plan.items.filter((i) => i.status !== "SKIPPED");
                  const done = items.filter((i) => i.status === "DONE").length;
                  const estimate = items.reduce((s, i) => s + i.cost, 0);
                  return (
                    <li key={plan.id}>
                      <Card className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h3 className="text-base font-semibold">{plan.title}</h3>
                            <p className="text-xs text-muted">
                              {formatDate(plan.createdAt)}
                              {plan.doctor ? `, ${plan.doctor.title} ${plan.doctor.user.name}` : ""}
                            </p>
                          </div>
                          <Badge tone={PLAN_STATUS[plan.status]?.tone}>{PLAN_STATUS[plan.status]?.label ?? plan.status}</Badge>
                        </div>
                        {items.length > 0 && (
                          <>
                            <Progress value={done} max={items.length} label={`${plan.title} progress`} className="mt-4" />
                            <p className="tabular mt-1.5 text-xs text-muted">
                              {done} of {items.length} steps done
                              {estimate > 0 ? `, estimate ${formatPaise(estimate)}` : ""}
                            </p>
                          </>
                        )}
                        <ol className="mt-4 space-y-2.5">
                          {plan.items.map((item) => (
                            <li key={item.id} className="flex items-start gap-3 text-sm">
                              <span
                                aria-hidden
                                className={
                                  item.status === "DONE"
                                    ? "mt-1 size-3 shrink-0 rounded-full bg-lagoon"
                                    : item.status === "SCHEDULED"
                                      ? "mt-1 size-3 shrink-0 rounded-full border-2 border-peacock"
                                      : "mt-1 size-3 shrink-0 rounded-full border-2 border-line"
                                }
                              />
                              <span className={item.status === "SKIPPED" ? "flex-1 text-muted line-through" : "flex-1 text-ink"}>
                                <span className="text-muted">Sitting {item.sitting}: </span>
                                {item.description}
                                {item.tooth ? ` (tooth ${item.tooth})` : ""}
                              </span>
                              <span className="shrink-0 text-xs text-muted">{ITEM_STATUS[item.status]}</span>
                            </li>
                          ))}
                        </ol>
                        {plan.notes && <p className="mt-4 rounded-xl bg-mist-2 px-3 py-2 text-sm text-ink-soft">{plan.notes}</p>}
                      </Card>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-2xl border border-dashed border-line px-5 py-6 text-sm text-muted">
                When your dentist plans a course of treatment, like a root canal and crown, each sitting appears here.
              </p>
            )}
          </section>
        </aside>

        <section aria-labelledby="visits" className="lg:order-1">
          <SectionHeading id="visits" title="Visits" />
          {visits.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="size-8" />}
              title="No visit notes yet"
              action={
                <LinkButton href={link("/portal/book")} variant="accent">
                  Book a visit
                </LinkButton>
              }
            >
              After each visit, your dentist&apos;s notes, procedures and prescriptions will appear here.
            </EmptyState>
          ) : (
            <ol className="relative space-y-6 border-l-2 border-mist pl-6 sm:pl-8">
              {visits.map((v) => (
                <li key={v.id} className="relative">
                  <span aria-hidden className="absolute top-1.5 -left-[calc(1.5rem+7px)] size-3 rounded-full bg-peacock ring-4 ring-enamel sm:-left-[calc(2rem+7px)]" />
                  <p className="text-sm font-medium text-peacock">{formatDateLong(v.date)}</p>
                  <Card className="mt-2 p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="text-base font-semibold">{v.appointment?.service?.name ?? v.chiefComplaint ?? "Visit"}</h3>
                      {v.doctor && (
                        <p className="text-sm text-muted">
                          {v.doctor.title} {v.doctor.user.name}
                        </p>
                      )}
                    </div>
                    <dl className="mt-3 space-y-2 text-sm">
                      {v.chiefComplaint && <Row label="You came in with">{v.chiefComplaint}</Row>}
                      {v.diagnosis && <Row label="Diagnosis">{v.diagnosis}</Row>}
                      {v.treatmentDone && <Row label="Treatment">{v.treatmentDone}</Row>}
                      {v.toothRecords.length > 0 && (
                        <Row label="Teeth">
                          {v.toothRecords.map((t) => `${t.tooth} (${t.procedure ?? t.condition})`).join(", ")}
                        </Row>
                      )}
                      {(v.nextVisitNote || v.followUpDate) && (
                        <Row label="Next step">
                          {v.nextVisitNote}
                          {v.followUpDate ? `${v.nextVisitNote ? ", " : ""}follow-up around ${formatDate(v.followUpDate)}` : ""}
                        </Row>
                      )}
                    </dl>
                    {(v.prescriptions.length > 0 || v.documents.length > 0) && (
                      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                        {v.prescriptions.map((rx) => (
                          <a
                            key={rx.id}
                            href={`/print/prescription/${rx.id}`}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex items-center gap-1.5 rounded-full bg-lagoon/10 px-3 py-1.5 text-sm font-medium text-lagoon hover:bg-lagoon/15"
                          >
                            <Pill className="size-3.5" aria-hidden />
                            Prescription {rx.code}
                          </a>
                        ))}
                        {v.documents.map((d) => (
                          <a
                            key={d.id}
                            href={fileUrl(d.fileId)}
                            target="_blank"
                            rel="noopener"
                            className="inline-flex items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-sm font-medium text-ink hover:bg-mist-2"
                          >
                            <FileText className="size-3.5" aria-hidden />
                            {d.title}
                          </a>
                        ))}
                      </div>
                    )}
                  </Card>
                </li>
              ))}
            </ol>
          )}
          {visitCount > PAGE_SIZE && (
            <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
              {page > 1 ? (
                <Link href={link(`/portal/history?page=${page - 1}`)} className="font-medium text-peacock hover:underline">
                  Newer visits
                </Link>
              ) : (
                <span />
              )}
              {page * PAGE_SIZE < visitCount ? (
                <Link href={link(`/portal/history?page=${page + 1}`)} className="font-medium text-peacock hover:underline">
                  Older visits
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[9rem_1fr] sm:gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-ink">{children}</dd>
    </div>
  );
}
