import Link from "next/link";
import { ArrowRight, CalendarCheck2, Phone } from "lucide-react";
import { Stars } from "@/components/ui/misc";
import { doctorPhoto } from "@/components/site/blocks";
import { PHOTO, unsplash } from "@/components/site/images";
import { ArchImage, SiteImage } from "@/components/site/site-image";
import { doctorName, type contactLinks, type SiteSettings, type WebsiteDoctor, type WebsiteReview } from "@/server/site/queries";
import { AccentText } from "./accent";
import { Reveal } from "./reveal";

/** Specialists as tall photo cards that fan out from a stack as they scroll in (server HTML shows them spread). */
export function DoctorCards({ doctors }: { doctors: WebsiteDoctor[] }) {
  if (!doctors.length) return null;
  const list = doctors.slice(0, 4);
  const mid = (list.length - 1) / 2;
  return (
    <section aria-labelledby="doctors-heading" className="overflow-x-clip py-20 sm:py-28">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 id="doctors-heading" className="text-balance font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[3.4rem]">
              <AccentText text={list.length === 1 ? "Meet your *specialist*" : "Meet your *specialists*"} />
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-ink-soft">The same doctor plans and carries out your treatment, sitting after sitting.</p>
          </div>
          <Link href="/doctors" className="inline-flex items-center gap-1.5 font-semibold text-peacock underline-offset-4 hover:underline">
            All doctors
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        <Reveal className={`mt-12 grid gap-5 sm:grid-cols-2 ${COLS[list.length] ?? "lg:grid-cols-4"}`}>
          {list.map((d, i) => {
            const fan = { "--fan-x": `${(mid - i) * 70}%`, "--fan-r": `${(i - mid) * 4}deg` } as React.CSSProperties;
            return (
              <Link
                key={d.id}
                href="/doctors"
                style={fan}
                className="fan-card group relative block aspect-[3/4] overflow-hidden rounded-[1.5rem] bg-cream-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-peacock"
              >
                <SiteImage
                  src={doctorPhoto(d, i)}
                  alt={doctorName(d)}
                  fill
                  sizes="(min-width: 1024px) 18rem, (min-width: 640px) 50vw, 100vw"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/85 via-ink/40 to-transparent p-5 pt-16">
                  <p className="font-display text-lg font-semibold text-white">{doctorName(d)}</p>
                  <p className="mt-0.5 text-sm text-white/75">{d.specialization}</p>
                </div>
              </Link>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}

const COLS: Record<number, string> = { 1: "sm:max-w-sm sm:grid-cols-1", 2: "lg:max-w-3xl", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4" };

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
