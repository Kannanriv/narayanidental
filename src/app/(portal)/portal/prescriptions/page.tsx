import type { Metadata } from "next";
import Link from "next/link";
import { Download, Pill } from "lucide-react";
import { PageHeading } from "@/components/portal/ui";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { getPortalContext, param, withP, type SearchParamsInput } from "@/server/portal/context";

export const metadata: Metadata = { title: "Prescriptions" };

const PAGE_SIZE = 20;

export default async function PrescriptionsPage({ searchParams }: { searchParams: SearchParamsInput }) {
  const { patient, searchParams: sp } = await getPortalContext(searchParams);
  const page = Math.max(1, Number(param(sp, "page")) || 1);
  const where = { patientId: patient.id, deletedAt: null };
  const [items, total] = await Promise.all([
    db.prescription.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
      include: { items: true, doctor: { include: { user: { select: { name: true } } } } },
    }),
    db.prescription.count({ where }),
  ]);
  const link = (href: string) => withP(href, patient.id);

  return (
    <div>
      <PageHeading title="Prescriptions" description={`Medicines prescribed to ${patient.firstName}. Download a copy to show at any pharmacy.`} />

      {items.length === 0 ? (
        <EmptyState icon={<Pill className="size-8" />} title="No prescriptions yet">
          When your dentist prescribes medicine, it appears here as a printable PDF.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {items.map((rx) => (
            <li key={rx.id}>
              <article className="flex h-full flex-col rounded-[1rem] border border-line bg-white shadow-soft">
                <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                  <div>
                    <h2 className="text-base font-semibold">{formatDate(rx.createdAt)}</h2>
                    <p className="text-sm text-muted">
                      {rx.doctor ? `${rx.doctor.title} ${rx.doctor.user.name}` : "Narayani Dental"}
                      <span className="text-muted/80">, Ref {rx.code}</span>
                    </p>
                  </div>
                  <span aria-hidden className="font-display text-2xl leading-none font-semibold text-peacock/30 italic">
                    Rx
                  </span>
                </header>
                <div className="flex-1 px-5 py-4">
                  {rx.items.length ? (
                    <ul className="space-y-3">
                      {rx.items.map((i) => (
                        <li key={i.id} className="flex gap-3">
                          <Pill className="mt-0.5 size-4 shrink-0 text-lagoon" aria-hidden />
                          <div className="min-w-0">
                            <p className="font-medium text-ink">{i.medicine}</p>
                            <p className="text-sm text-ink-soft">
                              <span className="tabular font-semibold">{i.dosage}</span> for {i.duration}
                              {i.instructions ? `, ${i.instructions.toLowerCase()}` : ""}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted">No medicines, advice only.</p>
                  )}
                  {rx.advice && <p className="mt-4 rounded-xl bg-mist-2 px-3 py-2 text-sm text-ink-soft">{rx.advice}</p>}
                </div>
                <footer className="px-5 pb-5">
                  <a href={`/print/prescription/${rx.id}`} target="_blank" rel="noopener" className={buttonClass("secondary", "sm")}>
                    <Download className="size-4" aria-hidden />
                    Download PDF
                  </a>
                </footer>
              </article>
            </li>
          ))}
        </ul>
      )}

      {total > PAGE_SIZE && (
        <nav aria-label="Pages" className="mt-6 flex justify-between text-sm">
          {page > 1 ? (
            <Link href={link(`/portal/prescriptions?page=${page - 1}`)} className="font-medium text-peacock hover:underline">
              Newer
            </Link>
          ) : (
            <span />
          )}
          {page * PAGE_SIZE < total ? (
            <Link href={link(`/portal/prescriptions?page=${page + 1}`)} className="font-medium text-peacock hover:underline">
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
