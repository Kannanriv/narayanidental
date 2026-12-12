import type { ReactNode } from "react";
import { ArchMark } from "@/components/portal/brand";
import type { ClinicSettingsData } from "@/server/settings";
import { fullAddress } from "@/server/settings";
import { PrintButton } from "./print-button";

/** A4 sheet with the clinic letterhead and a footer. */
export function Sheet({ settings, docTitle, docMeta, children, footerNote }: { settings: ClinicSettingsData; docTitle: string; docMeta: ReactNode; children: ReactNode; footerNote?: ReactNode }) {
  return (
    <>
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3 px-4 sm:px-0">
        <p className="text-sm text-muted">Use your browser&apos;s print dialog to save a PDF.</p>
        <PrintButton />
      </div>
      <article className="mx-auto flex min-h-[297mm] max-w-[210mm] flex-col bg-white px-[14mm] py-[12mm] text-[10.5pt] leading-snug text-ink shadow-lift print:min-h-0 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b-2 border-peacock pb-4">
          <div className="flex items-start gap-3">
            <ArchMark className="mt-0.5 h-11 w-10" />
            <div>
              <p className="font-display text-[17pt] leading-tight font-semibold text-peacock">{settings.name}</p>
              <p className="text-[9.5pt] text-ink-soft">{settings.tagline}</p>
              <p className="mt-1 max-w-[95mm] text-[9pt] text-muted">{fullAddress(settings)}</p>
            </div>
          </div>
          <div className="text-right text-[9pt] text-ink-soft">
            <p>{settings.phone}</p>
            <p>{settings.email}</p>
            {settings.gstin && <p className="mt-1">GSTIN {settings.gstin}</p>}
          </div>
        </header>

        <div className="mt-5 flex items-end justify-between gap-4">
          <h1 className="font-display text-[15pt] font-semibold text-ink">{docTitle}</h1>
          <div className="text-right text-[9.5pt] text-ink-soft">{docMeta}</div>
        </div>

        <div className="mt-4 flex-1">{children}</div>

        <footer className="mt-10 border-t border-line pt-3 text-center text-[8.5pt] text-muted">
          {footerNote && <p className="mb-1">{footerNote}</p>}
          <p>
            {settings.name}, {fullAddress(settings)}. {settings.phone}
          </p>
        </footer>
      </article>
    </>
  );
}

export function PatientBlock({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-8 gap-y-1 rounded-lg bg-mist-2 px-4 py-3 text-[9.5pt] print:bg-transparent print:px-0 print:ring-1 print:ring-line print:ring-inset">
      {rows.map(([k, v]) => (
        <div key={k} className="flex gap-2">
          <dt className="w-24 shrink-0 text-muted">{k}</dt>
          <dd className="font-medium text-ink">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
