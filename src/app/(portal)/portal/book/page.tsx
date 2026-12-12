import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { loadWizardData } from "@/components/booking/load";
import { fullName } from "@/lib/utils";
import { requirePatient } from "@/server/auth/session";

export const metadata: Metadata = { title: "Book an appointment", robots: { index: false } };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function PortalBookPage({ searchParams }: { searchParams: Promise<{ service?: string | string[]; doctor?: string | string[] }> }) {
  const account = await requirePatient();
  const patients = account.patients.filter((p) => p.registrationComplete && !p.deletedAt);
  if (patients.length === 0) redirect("/portal/register");

  const sp = await searchParams;
  const data = await loadWizardData();

  return (
    <div>
      <header className="mb-8 max-w-2xl">
        <h1 className="text-3xl font-semibold sm:text-4xl">Book an appointment</h1>
        <p className="mt-2 text-ink-soft">For you or anyone in your family. We&rsquo;ll send an SMS when the clinic confirms.</p>
      </header>
      <BookingWizard
        mode="portal"
        {...data}
        patients={patients.map((p) => ({ id: p.id, name: fullName(p), relation: p.relation }))}
        initialServiceId={one(sp.service)}
        initialDoctorId={one(sp.doctor)}
      />
    </div>
  );
}
