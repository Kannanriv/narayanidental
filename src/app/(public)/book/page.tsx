import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { loadWizardData } from "@/components/booking/load";
import { getPatientAccount } from "@/server/auth/session";

export const metadata: Metadata = {
  title: "Book a visit",
  description: "Book a dental appointment at Narayani Dental Clinic, Hosur, online. Choose your treatment, doctor and a time that suits you.",
  alternates: { canonical: "/book" },
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

export default async function BookPage({ searchParams }: { searchParams: Promise<{ service?: string | string[]; doctor?: string | string[] }> }) {
  const sp = await searchParams;
  const serviceId = one(sp.service);
  const doctorId = one(sp.doctor);

  // Signed-in patients with a completed registration book from the portal (family members, no OTP).
  const account = await getPatientAccount();
  if (account?.patients.some((p) => p.registrationComplete && !p.deletedAt)) {
    const q = new URLSearchParams();
    if (serviceId) q.set("service", serviceId);
    if (doctorId) q.set("doctor", doctorId);
    redirect(`/portal/book${q.size ? `?${q}` : ""}`);
  }

  const data = await loadWizardData();

  return (
    <div className="bg-mist-2">
      <div className="container-page py-10 sm:py-14">
        <header className="mb-8 max-w-2xl">
          <h1 className="text-4xl font-semibold leading-[1.05] sm:text-5xl">Book a visit</h1>
          <p className="mt-3 text-lg text-ink-soft">Four quick steps. You&rsquo;ll get an SMS once the clinic confirms your time.</p>
        </header>
        <BookingWizard mode="guest" {...data} initialServiceId={serviceId} initialDoctorId={doctorId} />
      </div>
    </div>
  );
}
