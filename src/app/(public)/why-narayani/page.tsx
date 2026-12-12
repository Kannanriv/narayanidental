import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Avatar } from "@/components/ui/misc";
import { CtaBand, doctorPhoto } from "@/components/site/blocks";
import { PHOTO, unsplash } from "@/components/site/images";
import { RatingBreakdown, ReviewCard } from "@/components/site/reviews";
import { PageIntro, SectionHeading } from "@/components/site/section";
import { ArchImage } from "@/components/site/site-image";
import { doctorName, getDoctors, getFeaturedReviews, getReviewSummary, getSiteSettings, getStats, getWhyUsPoints } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Why choose Narayani",
  description: "Root canal and implant specialists, sterilisation you can see, digital X-rays and written estimates. Why patients across Hosur choose Narayani Dental Clinic.",
  alternates: { canonical: "/why-narayani" },
};

const CARE_STORY = [
  {
    title: "Sterilised for you, opened in front of you",
    text: "Instruments go through cleaning, packing and a class B autoclave cycle, then stay sealed in their pouch until you are in the chair. Single-use items are used once and thrown away.",
    img: PHOTO.clinicA,
    alt: "A clean, prepared treatment room",
  },
  {
    title: "See what we see",
    text: "Digital X-rays need a fraction of the radiation of film and appear on screen in seconds, so your dentist can show you exactly which tooth is the problem and why.",
    img: PHOTO.xray,
    alt: "A dentist pointing out details on a dental X-ray",
  },
  {
    title: "Magnification for fine work",
    text: "Root canals happen in spaces narrower than a hair. Working under magnification with rotary instruments and an apex locator makes each canal cleaner and each sitting shorter.",
    img: PHOTO.loupes,
    alt: "A dentist wearing magnifying loupes",
  },
];

export default async function WhyPage() {
  const [points, stats, doctors, reviews, summary, settings] = await Promise.all([
    getWhyUsPoints(),
    getStats(),
    getDoctors(),
    getFeaturedReviews(3),
    getReviewSummary(),
    getSiteSettings(),
  ]);

  return (
    <>
      <PageIntro
        title="Why patients choose Narayani"
        lead="We are a root canal and implant practice first. That focus shapes everything else: how we sterilise, how we explain, and how we price."
        aside={
          <ArchImage
            src={unsplash(PHOTO.dentistPatientB, 900)}
            alt="A dentist explaining a treatment plan to a patient"
            sizes="(min-width: 1024px) 24rem, 100vw"
            priority
            className="mx-auto aspect-[4/5] w-full max-w-xs lg:mr-0"
          />
        }
      />

      {stats.length > 0 && (
        <section aria-label="Clinic in numbers" className="border-b border-line">
          <dl className="container-page grid grid-cols-2 gap-y-8 py-10 sm:py-12 lg:grid-cols-4">
            {stats.map((s) => (
              <div key={s.id} className="flex flex-col-reverse border-l-2 border-marigold pl-4">
                <dt className="mt-1 text-sm text-muted">{s.label}</dt>
                <dd className="font-display text-4xl font-semibold text-ink tabular">{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {points.length > 0 && (
        <section aria-labelledby="points-heading" className="container-page py-16 sm:py-24">
          <SectionHeading id="points-heading" title="What you can expect from us" />
          <ul className="mt-10 grid gap-x-12 sm:grid-cols-2 lg:grid-cols-3">
            {points.map((p) => (
              <li key={p.id} className="border-t border-line py-7">
                <span className="inline-flex size-12 items-center justify-center rounded-[999px_999px_0.75rem_0.75rem] bg-mist text-peacock">
                  <Icon name={p.icon} className="size-6" />
                </span>
                <h3 className="mt-4 text-xl font-semibold">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-ink-soft">{p.description}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="care-heading" className="bg-ink py-16 text-white sm:py-24">
        <div className="container-page">
          <SectionHeading
            id="care-heading"
            tone="dark"
            title="Sterilisation and technology, explained"
            lead="Good dentistry is mostly things you never see. Here is what happens behind the scenes."
          />
          <div className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
            {CARE_STORY.map((c) => (
              <article key={c.title}>
                <ArchImage src={unsplash(c.img, 700)} alt={c.alt} sizes="(min-width: 768px) 30vw, 100vw" className="aspect-[4/5] w-full max-w-sm" />
                <h3 className="mt-6 text-xl font-semibold text-white">{c.title}</h3>
                <p className="mt-2 leading-relaxed text-white/75">{c.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {doctors.length > 0 && (
        <section aria-labelledby="creds-heading" className="container-page py-16 sm:py-24">
          <SectionHeading
            id="creds-heading"
            title="Qualified, registered, experienced"
            action={
              <Link href="/doctors" className={buttonClass("secondary")}>
                Doctor profiles
              </Link>
            }
          />
          <ul className="mt-10 divide-y divide-line border-y border-line">
            {doctors.map((d, i) => (
              <li key={d.id} className="grid gap-4 py-6 sm:grid-cols-[auto_1fr_auto] sm:items-center sm:gap-6">
                <Avatar name={doctorName(d)} src={doctorPhoto(d, i)} size={64} />
                <div>
                  <p className="font-display text-xl font-semibold text-ink">{doctorName(d)}</p>
                  <p className="text-ink-soft">
                    {d.qualifications}
                    {d.experienceYears > 0 && <span className="text-muted">, {d.experienceYears}+ years</span>}
                  </p>
                </div>
                <p className="text-sm font-medium text-peacock">{d.specialization}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {reviews.length > 0 && (
        <section aria-labelledby="proof-heading" className="bg-mist-2 py-16 sm:py-24">
          <div className="container-page grid gap-12 lg:grid-cols-[18rem_1fr]">
            <div>
              <h2 id="proof-heading" className="text-3xl font-semibold">
                Don&rsquo;t take our word for it
              </h2>
              <RatingBreakdown summary={summary} className="mt-8" />
              <Link href="/reviews" className={buttonClass("secondary", "md", "mt-8")}>
                Read all reviews
              </Link>
            </div>
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {reviews.map((r) => (
                <li key={r.id}>
                  <ReviewCard review={r} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <div className="pt-16 sm:pt-24">
        <CtaBand settings={settings} title="See the difference at your first visit" />
      </div>
    </>
  );
}
