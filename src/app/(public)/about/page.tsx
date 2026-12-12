import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Avatar } from "@/components/ui/misc";
import { CtaBand, LocationBlock, doctorPhoto } from "@/components/site/blocks";
import { PHOTO, unsplash } from "@/components/site/images";
import { ArchLines } from "@/components/site/section";
import { Paragraphs } from "@/components/site/service-bits";
import { ArchImage, SiteImage } from "@/components/site/site-image";
import { doctorName, getDoctors, getGallery, getSiteSettings, getStats } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "About the clinic",
  description: "The story of Narayani Dental Clinic, a root canal and implant practice opposite Sabhari Eye Hospital in Hosur.",
  alternates: { canonical: "/about" },
};

const PRINCIPLES = [
  { title: "Save the natural tooth first", text: "Extraction is the last option we discuss, not the first. A well-done root canal can keep your own tooth for decades." },
  { title: "Explain, then treat", text: "You see the X-ray, hear the options in plain language and get the cost in writing before we begin." },
  { title: "Same dentist, start to finish", text: "Multi-sitting treatments stay with the doctor who planned them, so nothing is lost between visits." },
];

export default async function AboutPage() {
  const [settings, doctors, stats, gallery] = await Promise.all([getSiteSettings(), getDoctors(), getStats(), getGallery("Clinic")]);
  const clinicPhotos = gallery.length >= 3 ? gallery.slice(0, 3).map((g) => ({ src: g.imageUrl, alt: g.title })) : [
    { src: unsplash(PHOTO.clinicA, 900), alt: "Treatment room with dental chair" },
    { src: unsplash(PHOTO.clinicC, 900), alt: "Reception and waiting area" },
    { src: unsplash(PHOTO.clinicD, 900), alt: "Dental equipment ready for the next patient" },
  ];

  return (
    <>
      <header className="relative overflow-hidden">
        <ArchLines className="pointer-events-none absolute -right-28 top-0 hidden h-[120%] text-peacock/[0.07] lg:block" />
        <div className="container-page relative grid items-center gap-12 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.05] sm:text-[3.5rem]">{settings.aboutTitle}</h1>
            <div className="mt-6 max-w-xl space-y-4 text-lg leading-relaxed text-ink-soft">
              <Paragraphs text={settings.aboutText} />
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/book" className={buttonClass("accent", "lg")}>
                Book a visit
              </Link>
              <Link href="/why-narayani" className={buttonClass("secondary", "lg")}>
                Why Narayani
              </Link>
            </div>
          </div>
          <ArchImage
            src={settings.aboutImageUrl || unsplash(PHOTO.clinicB, 1000)}
            alt={`Inside ${settings.name}`}
            sizes="(min-width: 1024px) 28rem, 100vw"
            priority
            className="mx-auto aspect-[4/5] w-full max-w-md lg:mr-0"
          />
        </div>
      </header>

      <section aria-labelledby="mission-heading" className="bg-ink py-16 text-white sm:py-24">
        <div className="container-page grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <h2 id="mission-heading" className="text-3xl font-semibold text-white sm:text-[2.5rem] sm:leading-[1.1]">
              What we stand for
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-white/75">{settings.tagline}. Three promises guide every appointment.</p>
          </div>
          <ul className="divide-y divide-white/15 border-y border-white/15">
            {PRINCIPLES.map((p) => (
              <li key={p.title} className="py-6">
                <h3 className="text-xl font-semibold text-white">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-white/75">{p.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {stats.length > 0 && (
        <section aria-label="Clinic in numbers" className="border-b border-line">
          <dl className="container-page grid grid-cols-2 gap-y-8 py-10 lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.id} className="flex flex-col-reverse border-l-2 border-marigold pl-4">
                <dt className="mt-1 text-sm text-muted">{s.label}</dt>
                <dd className="font-display text-4xl font-semibold text-ink tabular">{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {doctors.length > 0 && (
        <section aria-labelledby="team-heading" className="container-page py-16 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="team-heading" className="text-3xl font-semibold sm:text-[2.5rem]">
              The team
            </h2>
            <Link href="/doctors" className="font-semibold text-peacock underline underline-offset-4">
              Full doctor profiles
            </Link>
          </div>
          <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((d, i) => (
              <li key={d.id} className="flex items-center gap-4">
                <Avatar name={doctorName(d)} src={doctorPhoto(d, i)} size={72} />
                <div>
                  <p className="font-display text-lg font-semibold text-ink">{doctorName(d)}</p>
                  <p className="text-sm text-muted">{d.specialization}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="photos-heading" className="container-page pb-16 sm:pb-24">
        <h2 id="photos-heading" className="text-3xl font-semibold sm:text-[2.5rem]">
          Inside the clinic
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-[1.2fr_1fr] sm:grid-rows-2">
          {clinicPhotos.map((p, i) => (
            <li key={i} className={i === 0 ? "sm:row-span-2" : undefined}>
              <div className={`relative h-full min-h-56 overflow-hidden bg-mist ${i === 0 ? "arch aspect-[4/5] sm:aspect-auto" : "aspect-[16/10] rounded-[var(--radius-card)]"}`}>
                <SiteImage src={p.src} alt={p.alt} fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover" />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="border-t border-line bg-mist-2">
        <LocationBlock settings={settings} />
      </div>
      <div className="pt-16 sm:pt-24">
        <CtaBand settings={settings} />
      </div>
    </>
  );
}
