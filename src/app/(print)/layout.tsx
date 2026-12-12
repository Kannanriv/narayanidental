import type { Metadata } from "next";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Minimal white document layout: no site chrome, A4 sheet on screen, edge-to-edge on paper. */
export default function PrintLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-[#e9eeec] py-6 text-ink print:bg-white print:py-0 sm:py-10">
      <style>{`@page { size: A4; margin: 12mm; } @media print { html, body { background: #fff !important; } }`}</style>
      {children}
    </div>
  );
}
