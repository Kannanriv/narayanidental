import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { CtaBand, DoctorProfile, JsonLd } from "@/components/site/blocks";
import { PageIntro } from "@/components/site/section";
import { siteUrl } from "@/server/settings";
import { doctorName, getDoctors, getSiteSettings } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Our dentists",
  description: "Meet the dentists at Narayani Dental Clinic, Hosur: qualifications, experience and the treatments they focus on.",
  alternates: { canonical: "/doctors" },
};

export default async function DoctorsPage() {
  const [doctors, settings] = await Promise.all([getDoctors(), getSiteSettings()]);
  return (
    <>
      <JsonLd
        data={doctors.map((d) => ({
          "@context": "https://schema.org",
          "@type": "Dentist",
          name: doctorName(d),
          medicalSpecialty: d.specialization,
          worksFor: { "@id": `${siteUrl()}/#clinic` },
        }))}
      />
      <PageIntro
        title="The dentists you'll see"
        lead="The doctor who examines you is the doctor who treats you. Here is who they are, where they trained and what they focus on."
      />
      <div className="container-page py-12 sm:py-16">
        {doctors.length === 0 ? (
          <EmptyState
            title="Doctor profiles are on their way"
            action={
              <Link href="/book" className={buttonClass("accent")}>
                Book a visit
              </Link>
            }
          >
            You can still book online; we&rsquo;ll match you with the right dentist for your treatment.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {doctors.map((d, i) => (
              <li key={d.id} className="py-12 first:pt-0 last:pb-0">
                <DoctorProfile doctor={d} index={i} layout="wide" />
              </li>
            ))}
          </ul>
        )}
      </div>
      <CtaBand settings={settings} />
    </>
  );
}
