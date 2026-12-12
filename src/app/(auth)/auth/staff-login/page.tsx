import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { safeNext } from "@/server/auth/redirect";
import { getStaff } from "@/server/auth/session";
import { fullAddress, getSettings } from "@/server/settings";
import { AuthShell } from "../auth-shell";
import { StaffLoginForm } from "./staff-form";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

const DEMO = [
  ["Admin", "admin@narayanidental.in"],
  ["Doctor", "dr.narayani@narayanidental.in"],
  ["Front desk", "frontdesk@narayanidental.in"],
  ["Accounts", "accounts@narayanidental.in"],
] as const;

export default async function StaffLoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const rawNext = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = rawNext ? safeNext(rawNext, "/admin") : undefined;

  // Only an existing staff session redirects; a patient on a shared device can still reach the staff form.
  if (await getStaff()) redirect(next ?? "/admin");

  const settings = await getSettings();
  const isDev = process.env.NODE_ENV !== "production";

  const aside = (
    <>
      <h2 className="text-[2.1rem] leading-[1.1] font-semibold text-white">Clinic console</h2>
      <p className="mt-4 text-[0.95rem] text-white/80">Appointments, patient records, billing and the website, for the Narayani Dental team.</p>
    </>
  );

  return (
    <AuthShell address={fullAddress(settings)} aside={aside}>
      <h1 className="text-[1.9rem] leading-tight font-semibold">Staff sign in</h1>
      <p className="mt-2 mb-8 text-[0.95rem] text-muted">Use the email and password your administrator gave you.</p>
      <StaffLoginForm next={next} />

      {isDev && (
        <details className="mt-8 rounded-2xl border border-dashed border-line bg-white/70 px-4 py-3 text-sm">
          <summary className="cursor-pointer font-medium text-ink">Demo accounts (development only)</summary>
          <p className="mt-2 text-muted">
            Password for all: <code className="rounded bg-mist px-1.5 py-0.5 text-ink">Narayani@2026</code>
          </p>
          <dl className="mt-2 space-y-1">
            {DEMO.map(([role, email]) => (
              <div key={email} className="flex justify-between gap-3">
                <dt className="text-muted">{role}</dt>
                <dd className="truncate text-ink">{email}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      <p className="mt-10 border-t border-line pt-5 text-sm text-muted">
        Looking for your records?{" "}
        <Link href="/auth/login" className="font-medium text-peacock underline-offset-4 hover:underline">
          Patient sign in
        </Link>
      </p>
    </AuthShell>
  );
}
