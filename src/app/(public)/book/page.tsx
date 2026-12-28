import type { Metadata } from "next";
import { BookingWizard } from "@/components/booking/booking-wizard";
import { loadWizardData } from "@/components/booking/load";
import { PortalRedirect } from "@/components/booking/portal-redirect";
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
  // Done in the browser on open only: the code check signs a guest in mid-booking, and a server redirect
  // on that refresh would replace the confirmation with the portal page.
  const account = await getPatientAccount();
  const registered = !!account?.patients.some((p) => p.registrationComplete && !p.deletedAt);
  const q = new URLSearchParams();
  if (serviceId) q.set("service", serviceId);
  if (doctorId) q.set("doctor", doctorId);

  const data = await loadWizardData();

  return (
    <div className="bg-mist-2" data-hide-mobile-bar>
      <div className="container-page py-10 sm:py-14">
        <header className="mb-6 max-w-2xl">
          <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">Book a visit</h1>
          <p className="mt-2 text-ink-soft">Takes about a minute. No account needed.</p>
        </header>
        <PortalRedirect active={registered} to={`/portal/book${q.size ? `?${q}` : ""}`}>
          <BookingWizard mode="guest" {...data} initialServiceId={serviceId} initialDoctorId={doctorId} />
        </PortalRedirect>
      </div>
    </div>
  );
}
