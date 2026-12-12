import type { Metadata } from "next";
import { ExternalLink, FileImage, FileText, ScanLine } from "lucide-react";
import { PageHeading, Segmented } from "@/components/portal/ui";
import { EmptyState } from "@/components/ui/misc";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { getPortalContext, param, withP, type SearchParamsInput } from "@/server/portal/context";
import { fileUrl } from "@/server/storage";

export const metadata: Metadata = { title: "Documents" };

const TYPE_LABEL: Record<string, string> = { XRAY: "X-ray", OPG: "OPG scan", REPORT: "Report", PHOTO: "Photo", CONSENT: "Consent form", OTHER: "Document" };
const FILTERS = [
  { key: "all", label: "All" },
  { key: "imaging", label: "X-rays", types: ["XRAY", "OPG"] },
  { key: "other", label: "Reports and photos", types: ["REPORT", "PHOTO", "CONSENT", "OTHER"] },
] as const;

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default async function DocumentsPage({ searchParams }: { searchParams: SearchParamsInput }) {
  const { patient, searchParams: sp } = await getPortalContext(searchParams);
  const filter = FILTERS.find((f) => f.key === param(sp, "type")) ?? FILTERS[0];
  const docs = await db.document.findMany({
    where: {
      patientId: patient.id,
      deletedAt: null,
      sharedWithPatient: true,
      ...("types" in filter ? { type: { in: [...filter.types] } } : {}),
    },
    include: { file: { select: { mimeType: true, size: true } }, visit: { select: { date: true } } },
    orderBy: { createdAt: "desc" },
    take: 60,
  });
  const link = (href: string) => withP(href, patient.id);

  return (
    <div>
      <PageHeading title="Documents" description={`X-rays, scans and reports your dentist has shared for ${patient.firstName}.`} />
      <Segmented
        label="Document type"
        items={FILTERS.map((f) => ({ href: link(f.key === "all" ? "/portal/documents" : `/portal/documents?type=${f.key}`), label: f.label, active: f.key === filter.key }))}
      />

      {docs.length === 0 ? (
        <EmptyState icon={<ScanLine className="size-8" />} title={filter.key === "all" ? "No documents shared yet" : "Nothing in this category"}>
          Your dentist can share X-rays and reports with you after your visit. Ask at the front desk if you need a copy of something.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {docs.map((d) => {
            const isImage = d.file.mimeType.startsWith("image/");
            const url = fileUrl(d.fileId);
            return (
              <li key={d.id}>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener"
                  className="group flex h-full flex-col overflow-hidden rounded-[1rem] border border-line bg-white shadow-soft transition-shadow hover:shadow-lift"
                >
                  <div className="relative flex aspect-[4/3] items-center justify-center overflow-hidden bg-ink">
                    {isImage ? (
                      // eslint-disable-next-line @next/next/no-img-element -- user-uploaded file served by /api/files with access checks
                      <img src={url} alt="" loading="lazy" className="size-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
                    ) : d.file.mimeType === "application/pdf" ? (
                      <FileText className="size-10 text-white/60" aria-hidden />
                    ) : (
                      <FileImage className="size-10 text-white/60" aria-hidden />
                    )}
                    <span className="absolute top-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[0.7rem] font-semibold text-ink">{TYPE_LABEL[d.type] ?? "Document"}</span>
                  </div>
                  <div className="flex flex-1 flex-col gap-0.5 p-3">
                    <p className="line-clamp-2 text-sm font-semibold text-ink">{d.title}</p>
                    <p className="text-xs text-muted">
                      {formatDate(d.visit?.date ?? d.createdAt)}, {formatSize(d.file.size)}
                    </p>
                    <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-medium text-peacock">
                      Open
                      <ExternalLink className="size-3" aria-hidden />
                      <span className="sr-only">(opens in a new tab)</span>
                    </span>
                  </div>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
