import Link from "next/link";
import { ChevronDown, Clock3, MapPin, Navigation, Phone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { contactLinks, doctorName, todaysHours, type SiteSettings, type WebsiteDoctor } from "@/server/site/queries";
import { PHOTO, unsplash } from "./images";
import { ArchLines } from "./section";
import { ArchImage } from "./site-image";

/** JSON-LD script tag (escapes "<" so content can't break out of the script). */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

/** Accordion built on native details/summary (keyboard and screen-reader friendly without JS). */
export function FaqList({ items, className }: { items: { id: string; question: string; answer: string }[]; className?: string }) {
  return (
    <div className={cn("divide-y divide-line border-y border-line", className)}>
      {items.map((f) => (
        <details key={f.id} className="faq-item group">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-5 text-left font-display text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
            {f.question}
            <ChevronDown className="mt-1 size-5 shrink-0 text-peacock transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="-mt-1 max-w-3xl pb-6 leading-relaxed text-ink-soft">
            {f.answer.split(/\n\s*\n/).map((p, i) => (
              <p key={i} className={i ? "mt-3" : undefined}>
                {p}
              </p>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

const DOCTOR_FALLBACKS = [PHOTO.doctorFemale, PHOTO.doctorMale, PHOTO.doctorFemaleScrubs, PHOTO.doctorMaleScrubs];

export function doctorPhoto(d: WebsiteDoctor, index: number) {
  return d.photoUrl || unsplash(DOCTOR_FALLBACKS[index % DOCTOR_FALLBACKS.length], 800);
}

/** Doctor profile: arch portrait, credentials, bio and a "Book with" action. */
export function DoctorProfile({ doctor, index, layout = "card" }: { doctor: WebsiteDoctor; index: number; layout?: "card" | "wide" }) {
  const name = doctorName(doctor);
  const wide = layout === "wide";
  return (
    <article className={cn("grid gap-6", wide ? "md:grid-cols-[minmax(0,18rem)_1fr] md:gap-10 lg:gap-14" : "")}>
      <ArchImage
        src={doctorPhoto(doctor, index)}
        alt={`Portrait of ${name}`}
        sizes={wide ? "(min-width: 768px) 18rem, 100vw" : "(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw"}
        className={cn("aspect-[4/5] w-full", wide ? "max-w-[18rem]" : "max-w-sm")}
      />
      <div className={wide ? "md:pt-6" : undefined}>
        <h3 className="text-2xl font-semibold">{name}</h3>
        <p className="mt-1 font-medium text-peacock">{doctor.specialization}</p>
        <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_1fr]">
          <dt className="text-muted">Qualifications</dt>
          <dd className="text-ink">{doctor.qualifications}</dd>
          {doctor.experienceYears > 0 && (
            <>
              <dt className="text-muted">Experience</dt>
              <dd className="text-ink">{doctor.experienceYears}+ years in practice</dd>
            </>
          )}
          {doctor.registrationNo && (
            <>
              <dt className="text-muted">Registration</dt>
              <dd className="text-ink tabular">{doctor.registrationNo}</dd>
            </>
          )}
        </dl>
        {doctor.bio && <p className={cn("mt-4 leading-relaxed text-ink-soft", !wide && "line-clamp-4")}>{doctor.bio}</p>}
        <Link href={`/book?doctor=${doctor.id}`} className={buttonClass("secondary", "md", "mt-6")}>
          Book with {name}
        </Link>
      </div>
    </article>
  );
}

/** Map + hours + directions. */
export function LocationBlock({ settings, heading = "Find us opposite Sabhari Eye Hospital" }: { settings: SiteSettings; heading?: string }) {
  const links = contactLinks(settings);
  const today = todaysHours(settings);
  return (
    <section aria-labelledby="location-heading" className="py-16 sm:py-24">
      <div className="container-page grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-stretch">
        <div>
          <h2 id="location-heading" className="text-3xl font-semibold sm:text-[2.5rem] sm:leading-[1.1]">
            {heading}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-soft">{links.address}</p>
          <p className="mt-2 text-ink-soft">Look for the clinic directly across the road from {settings.landmark.replace(/^opposite\s+/i, "")}.</p>

          <div className="mt-8 rounded-[var(--radius-card)] border border-line bg-white p-6">
            <p className="flex items-center gap-2 font-semibold text-ink">
              <Clock3 className="size-4 text-peacock" aria-hidden />
              {today ? <>Open today, {today}</> : "Closed today"}
            </p>
            <dl className="mt-4 space-y-2 text-sm">
              {settings.hours.map((h, i) => (
                <div key={i} className="flex justify-between gap-4">
                  <dt className="text-muted">{h.day}</dt>
                  <dd className="tabular text-right text-ink">{h.time}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <a href={links.mapLink} target="_blank" rel="noopener noreferrer" className={buttonClass("primary", "md")}>
              <Navigation className="size-4" aria-hidden />
              Get directions
            </a>
            <a href={links.tel} className={buttonClass("secondary", "md")}>
              <Phone className="size-4" aria-hidden />
              Call {settings.phone}
            </a>
          </div>
        </div>
        <div className="relative min-h-80 overflow-hidden rounded-[1.5rem] border border-line bg-mist">
          <iframe
            src={links.mapEmbed}
            title={`Map showing ${settings.name}`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="absolute inset-0 size-full border-0"
          />
          <span className="pointer-events-none absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-ink shadow-soft">
            <MapPin className="size-4 text-peacock" aria-hidden />
            {settings.landmark}
          </span>
        </div>
      </div>
    </section>
  );
}

/** Closing call to action on a peacock arch panel. */
export function CtaBand({
  settings,
  title = "Toothache, or just overdue a check-up?",
  lead = "Book online in about a minute and see every open slot, or call and we'll find you the earliest time.",
}: {
  settings: SiteSettings;
  title?: string;
  lead?: string;
}) {
  const links = contactLinks(settings);
  return (
    <section aria-labelledby="cta-heading" className="container-page pb-16 sm:pb-24">
      <div className="relative overflow-hidden rounded-[2rem] bg-peacock px-6 py-12 text-white sm:px-12 sm:py-16">
        <ArchLines className="pointer-events-none absolute -bottom-24 right-0 h-[140%] text-white/10" />
        <div className="relative max-w-2xl">
          <h2 id="cta-heading" className="text-3xl font-semibold text-white sm:text-[2.5rem] sm:leading-[1.1]">
            {title}
          </h2>
          <p className="mt-4 text-lg text-white/80">{lead}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/book" className={buttonClass("accent", "lg")}>
              Book a visit
            </Link>
            <a href={links.tel} className={buttonClass("outline-light", "lg")}>
              <Phone className="size-4" aria-hidden />
              Call {settings.phone}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Link-based filter chips (works without JS; state lives in the URL). */
export function FilterChips({ label, items }: { label: string; items: { href: string; label: string; active: boolean; count?: number }[] }) {
  return (
    <nav aria-label={label}>
      <ul className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        {items.map((i) => (
          <li key={i.href} className="shrink-0">
            <Link
              href={i.href}
              scroll={false}
              aria-current={i.active ? "page" : undefined}
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 ring-inset transition-colors",
                i.active ? "bg-ink text-white ring-ink" : "bg-white text-ink-soft ring-line hover:text-ink hover:ring-peacock/40",
              )}
            >
              {i.label}
              {i.count !== undefined && <span className={cn("tabular", i.active ? "text-white/70" : "text-muted")}>{i.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
