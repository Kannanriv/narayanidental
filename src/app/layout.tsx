import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Figtree, Instrument_Serif } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage", display: "swap" });
const sans = Figtree({ subsets: ["latin"], variable: "--font-figtree", display: "swap" });
// Italic serif used only for accent words in headlines.
const accent = Instrument_Serif({ weight: "400", style: ["italic"], subsets: ["latin"], variable: "--font-instrument", display: "swap" });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Narayani Dental Clinic, Hosur | Root Canal & Implant Specialists",
    template: "%s | Narayani Dental Clinic, Hosur",
  },
  description:
    "Painless root canals, dental implants, braces, aligners and family dentistry in Hosur. Book your visit online at Narayani Dental Clinic, opposite Sabhari Eye Hospital.",
  applicationName: "Narayani Dental Clinic",
  openGraph: { type: "website", locale: "en_IN", siteName: "Narayani Dental Clinic" },
};

export const viewport: Viewport = {
  themeColor: "#2d3e61",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${sans.variable} ${accent.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
