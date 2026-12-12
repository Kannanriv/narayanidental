import { Eye, EyeOff, FileText, Trash2 } from "lucide-react";
import { Section } from "@/components/dashboard/clinical/bits";
import { ConfirmButton } from "@/components/dashboard/clinical/confirm-button";
import { DocumentUpload } from "@/components/dashboard/clinical/document-upload";
import { Badge } from "@/components/ui/badge";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/time";
import { deleteDocumentAction, toggleDocumentShareAction } from "@/server/clinical/actions";
import { DOCUMENT_TYPE_LABEL } from "@/server/clinical/format";
import { getDocuments } from "@/server/clinical/queries";
import { fileUrl } from "@/server/storage";

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export async function DocumentsTab({ patientId }: { patientId: string }) {
  const [docs, visits] = await Promise.all([
    getDocuments(patientId),
    db.visit.findMany({ where: { patientId, deletedAt: null }, orderBy: { date: "desc" }, take: 5, select: { id: true, date: true } }),
  ]);
  return (
    <div className="space-y-5">
      <Section title="Upload" description="X-rays, OPGs, reports, clinical photos and signed consent forms.">
        <DocumentUpload patientId={patientId} visits={visits.map((v) => ({ id: v.id, label: formatDate(v.date) }))} />
      </Section>
      {docs.length === 0 ? (
        <p className="rounded-[var(--radius-card)] border border-dashed border-line bg-white/60 px-5 py-8 text-center text-sm text-muted">No documents yet. Uploads appear here as a gallery.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {docs.map((d) => {
            const url = fileUrl(d.file.id);
            const image = d.file.mimeType.startsWith("image/");
            return (
              <li key={d.id} className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-white shadow-soft">
                <a href={url} target="_blank" rel="noreferrer" className="block aspect-[4/3] bg-ink/90" aria-label={`Open ${d.title}`}>
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- user upload served by /api/files with auth
                    <img src={url} alt="" loading="lazy" className="size-full object-contain" />
                  ) : (
                    <span className="grid size-full place-items-center bg-mist-2 text-peacock">
                      <FileText className="size-10" aria-hidden />
                    </span>
                  )}
                </a>
                <div className="flex items-start justify-between gap-2 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink" title={d.title}>
                      {d.title}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <Badge>{DOCUMENT_TYPE_LABEL[d.type]}</Badge>
                      <span className="tabular">{formatDate(d.createdAt)}</span>
                      <span className="tabular">{kb(d.file.size)}</span>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <form action={toggleDocumentShareAction}>
                      <input type="hidden" name="patientId" value={patientId} />
                      <input type="hidden" name="documentId" value={d.id} />
                      <button
                        type="submit"
                        className="rounded-lg p-1.5 text-muted hover:bg-mist hover:text-ink"
                        aria-label={d.sharedWithPatient ? "Hide from patient portal" : "Share in patient portal"}
                        title={d.sharedWithPatient ? "Shared with patient. Click to hide" : "Hidden from patient. Click to share"}
                      >
                        {d.sharedWithPatient ? <Eye className="size-4 text-peacock" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
                      </button>
                    </form>
                    <form action={deleteDocumentAction}>
                      <input type="hidden" name="patientId" value={patientId} />
                      <input type="hidden" name="documentId" value={d.id} />
                      <ConfirmButton iconOnly label="Delete document" icon={<Trash2 className="size-4" aria-hidden />} title={`Delete ${d.title}?`} body="It is removed from the record and the patient portal." confirmLabel="Delete document" />
                    </form>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
