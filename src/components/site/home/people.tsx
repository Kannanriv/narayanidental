import Link from "next/link";
import { ArrowRight, CalendarCheck2, Phone } from "lucide-react";
import { Stars } from "@/components/ui/misc";
import { doctorPhoto } from "@/components/site/blocks";
import { PHOTO, unsplash } from "@/components/site/images";
import { ArchImage } from "@/components/site/site-image";
import { doctorName, type contactLinks, type SiteSettings, type WebsiteDoctor, type WebsiteReview } from "@/server/site/queries";
import { AccentText } from "./accent";
import { DoctorCardRow } from "./doctor-cards";
import { Reveal } from "./reveal";

/** Specialists: a big heading with arrows, then studio-style cards; one is raised (see doctor-cards.tsx). */
export function DoctorCards({ doctors }: { doctors: WebsiteDoctor[] }) {
  if (!doctors.length) return null;
  // Only what the cards show: never the consultation fee.
  const list = doctors.slice(0, 4).map((d, i) => ({
    id: d.id,
    name: doctorName(d),
    role: d.specialization,
    photo: doctorPhoto(d, i),
    qualifications: d.qualifications,
    experienceYears: d.experienceYears,
    bio: d.bio,
  }));
  return (
    <section aria-labelledby="doctors-heading" className="overflow-x-clip py-20 sm:py-28">
      <div className="container-page">
        <DoctorCardRow doctors={list}>
          <div className="max-w-2xl">
            <h2 id="doctors-heading" className="text-balance font-display text-5xl font-semibold leading-[1] tracking-[-0.045em] sm:text-7xl">
              {list.length === 1 ? "Meet your specialist" : "Meet your specialists"}
            </h2>
            <p className="mt-5 max-w-md leading-relaxed text-ink-soft">
              The same doctor plans and carries out your treatment, sitting after sitting.{" "}
              <Link href="/doctors" className="font-semibold text-peacock underline-offset-4 hover:underline">
                All doctors
              </Link>
            </p>
          </div>
        </DoctorCardRow>
      </div>
    </section>
  );
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");

/** Patient reviews as soft warm cards. */
export function ReviewCards({ reviews, average, count }: { reviews: WebsiteReview[]; average: number; count: number }) {
  if (!reviews.length) return null;
  return (
    <section aria-labelledby="reviews-heading" className="py-20 sm:py-28">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="reviews-heading" className="text-balance font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl">
            <AccentText text="In our patients' *words*" />
          </h2>
          {count > 0 && (
            <p className="mt-5 inline-flex flex-wrap items-center justify-center gap-2 text-lg text-ink-soft">
              <Stars rating={average} size={16} />
              <span>
                <span className="font-semibold text-ink">{average.toFixed(1)}</span> from {count} {count === 1 ? "review" : "reviews"}
              </span>
            </p>
          )}
        </div>
        <ul className="mt-12 grid gap-4 md:grid-cols-3">
          {reviews.slice(0, 6).map((r, i) => (
            <Reveal as="li" key={r.id} delay={(i % 3) * 90} className="flex flex-col rounded-[1.25rem] bg-cream-2/70 p-6">
              <div className="flex items-center justify-between">
                <Stars rating={r.rating} size={13} />
                <span className="text-sm text-muted tabular">{r.rating}/5</span>
              </div>
              <blockquote className="mt-4 line-clamp-5 flex-1 leading-relaxed text-ink">“{r.text}”</blockquote>
              <div className="mt-6 flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-full bg-peacock text-sm font-semibold text-white">{initials(r.authorName)}</span>
                <div>
                  <p className="font-semibold text-ink">{r.authorName}</p>
                  <p className="text-sm text-muted">{r.service?.name ?? r.authorMeta ?? "Patient"}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ul>
        <div className="mt-10 text-center">
          <Link href="/reviews" className="inline-flex items-center gap-1.5 font-semibold text-peacock underline-offset-4 hover:underline">
            Read all reviews
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

/** The closing band: warm copper, an arch-framed smile, and the two ways to start. */
export function HomeCta({ settings, links }: { settings: SiteSettings; links: ReturnType<typeof contactLinks> }) {
  return (
    <section aria-labelledby="cta-heading" className="overflow-hidden pt-16 sm:pt-20">
      <div className="container-page grid items-end gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <ArchImage src={unsplash(PHOTO.smileA, 900)} alt="A patient smiling after treatment" sizes="(min-width: 1024px) 26rem, 80vw" className="mx-auto aspect-[4/5] w-[78%] max-w-sm lg:mx-0 lg:w-full" />
        <div className="pb-14 sm:pb-20 lg:pb-24">
          <h2 id="cta-heading" className="text-balance font-display text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-ink sm:text-6xl">
            Your calmer dental visit <span className="text-ink/70">starts here</span>
          </h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-ink/75">Pick a time online in about a minute. We confirm by SMS and send a reminder before your visit.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/book" className="inline-flex h-13 items-center gap-2 rounded-full bg-ink px-6 py-3.5 font-semibold text-white hover:bg-ink-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
              <CalendarCheck2 className="size-5" aria-hidden />
              Book a consultation
            </Link>
            <a href={links.tel} className="inline-flex h-13 items-center gap-2 rounded-full bg-white px-6 py-3.5 font-semibold text-ink hover:bg-enamel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
              <Phone className="size-5" aria-hidden />
              {settings.phone}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
