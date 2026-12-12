import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarCheck, Pill, ReceiptIndianRupee } from "lucide-react";
import { safeNext } from "@/server/auth/redirect";
import { getSession } from "@/server/auth/session";
import { fullAddress, getSettings } from "@/server/settings";
import { AuthShell } from "../auth-shell";
import { OtpLoginForm } from "./otp-form";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Narayani Dental patient portal with your mobile number.",
  robots: { index: false },
};

export default async function PatientLoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const rawNext = Array.isArray(sp.next) ? sp.next[0] : sp.next;
  const next = rawNext ? safeNext(rawNext, "/portal") : undefined;

  const { staff, patient } = await getSession();
  if (patient) redirect(next ?? "/portal");
  if (staff) redirect("/admin");

  const settings = await getSettings();

  const aside = (
    <>
      <h2 className="text-[2.1rem] leading-[1.1] font-semibold text-white">Everything about your care, in one calm place.</h2>
      <ul className="mt-8 space-y-4 text-[0.95rem] text-white/85">
        <li className="flex items-center gap-3">
          <CalendarCheck className="size-5 shrink-0 text-marigold" aria-hidden />
          Book, move or cancel visits for the whole family
        </li>
        <li className="flex items-center gap-3">
          <Pill className="size-5 shrink-0 text-marigold" aria-hidden />
          Download prescriptions and see your treatment history
        </li>
        <li className="flex items-center gap-3">
          <ReceiptIndianRupee className="size-5 shrink-0 text-marigold" aria-hidden />
          Pay bills online and keep every receipt
        </li>
      </ul>
    </>
  );

  return (
    <AuthShell address={fullAddress(settings)} aside={aside}>
      <h1 className="text-[1.9rem] leading-tight font-semibold">Sign in to your portal</h1>
      <p className="mt-2 mb-8 text-[0.95rem] text-muted">New here? Use the same steps. We&apos;ll set up your account after you verify your number.</p>
      <OtpLoginForm next={next} />
      <p className="mt-10 border-t border-line pt-5 text-sm text-muted">
        Work at the clinic?{" "}
        <Link href="/auth/staff-login" className="font-medium text-peacock underline-offset-4 hover:underline">
          Staff sign in
        </Link>
      </p>
    </AuthShell>
  );
}
