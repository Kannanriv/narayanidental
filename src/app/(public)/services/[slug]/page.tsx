import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronRight, Clock3, FileText, MessageCircle, Phone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Avatar, Stars } from "@/components/ui/misc";
import { CtaBand, FaqList, JsonLd, doctorPhoto } from "@/components/site/blocks";
import { serviceFallbackImage } from "@/components/site/images";
import { ReviewCard } from "@/components/site/reviews";
import { ArchLines } from "@/components/site/section";
import { Paragraphs, durationLabel, priceFromLabel } from "@/components/site/service-bits";
import { ArchImage } from "@/components/site/site-image";
import { VideoCard } from "@/components/site/video-card";
import { siteUrl } from "@/server/settings";
import { contactLinks, doctorName, getDoctors, getReviewSummary, getServiceBySlug, getSiteSettings } from "@/server/site/queries";

export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = await getServiceBySlug(slug);
  if (!s) return { title: "Treatment not found" };
  const price = priceFromLabel(s.priceFrom);
  return {
    title: `${s.name} in Hosur`,
    description: [s.tagline, price ? `Starting ${price}.` : null, "Written estimate before treatment."].filter(Boolean).join(" ").slice(0, 160),
    alternates: { canonical: `/services/${s.slug}` },
    openGraph: { title: `${s.name} | Narayani Dental Clinic`, images: s.imageUrl ? [s.imageUrl] : undefined },
  };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service) notFound();
  const [settings, doctors, summary] = await Promise.all([getSiteSettings(), getDoctors(), getReviewSummary(service.id)]);
  const links = contactLinks(settings);
  const price = priceFromLabel(service.priceFrom);
  const bookHref = `/book?service=${service.id}`;
  const description = service.description || service.tagline;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "MedicalProcedure",
      name: service.name,
      description: service.tagline || service.description.slice(0, 300),
      url: `${siteUrl()}/services/${service.slug}`,
      ...(service.procedureSteps.length ? { howPerformed: service.procedureSteps.join(" ") } : {}),
    },
    ...(service.faqs.length
      ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: service.faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
          },
        ]
      : []),
  ];

  return (
    <>
      <JsonLd data={jsonLd} />
      <header className="relative overflow-hidden border-b border-line bg-mist-2">
        <ArchLines className="pointer-events-none absolute -left-24 top-0 hidden h-[120%] text-peacock/[0.07] lg:block" />
        <div className="container-page relative grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
          <div>
            <nav aria-label="Breadcrumb">
              <ol className="flex flex-wrap items-center gap-1 text-sm text-muted">
                <li>
                  <Link href="/services" className="hover:text-peacock">
                    Treatments
                  </Link>
                </li>
                {service.category && (
                  <li className="flex items-center gap-1">
                    <ChevronRight className="size-3.5" aria-hidden />
                    <Link href={`/services?category=${service.category.slug}`} className="hover:text-peacock">
                      {service.category.name}
                    </Link>
                  </li>
                )}
              </ol>
            </nav>
            <h1 className="mt-4 text-4xl font-semibold leading-[1.03] sm:text-[3.5rem]">{service.name}</h1>
            {service.tagline && <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft sm:text-xl">{service.tagline}</p>}
            <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
              {price && (
                <div>
                  <dt className="text-sm text-muted">Starting price</dt>
                  <dd className="font-display text-2xl font-semibold text-ink tabular">{price.replace("from ", "")}</dd>
                </div>
              )}
              <div>
                <dt className="text-sm text-muted">Each sitting</dt>
                <dd className="font-display text-2xl font-semibold text-ink">{durationLabel(service.durationMins)}</dd>
              </div>
              {summary.count > 0 && (
                <div>
                  <dt className="text-sm text-muted">Patient rating</dt>
                  <dd className="flex items-center gap-2 font-display text-2xl font-semibold text-ink tabular">
                    {summary.average.toFixed(1)}
                    <Stars rating={summary.average} size={15} />
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-8 flex flex-wrap gap-3">
              {service.bookable && (
                <Link href={bookHref} className={buttonClass("accent", "lg")}>
                  Book a visit
                </Link>
              )}
              <a href={links.tel} className={buttonClass("secondary", "lg")}>
                <Phone className="size-4" aria-hidden />
                Call to ask
              </a>
            </div>
          </div>
          <ArchImage
            src={service.imageUrl || serviceFallbackImage(service)}
            alt={`${service.name} at Narayani Dental Clinic`}
            sizes="(min-width: 1024px) 26rem, 100vw"
            priority
            className="mx-auto aspect-[4/5] w-full max-w-sm lg:mr-0"
          />
        </div>
      </header>

      <div className="container-page grid gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_21rem] lg:gap-16">
        <div className="min-w-0 space-y-16">
          {description && (
            <section aria-labelledby="about-heading">
              <h2 id="about-heading" className="text-2xl font-semibold sm:text-3xl">
                About this treatment
              </h2>
              <div className="mt-4 max-w-2xl space-y-4 text-lg leading-relaxed text-ink-soft">
                <Paragraphs text={description} />
              </div>
            </section>
          )}

          {service.benefits.length > 0 && (
            <section aria-labelledby="benefits-heading">
              <h2 id="benefits-heading" className="text-2xl font-semibold sm:text-3xl">
                What it does for you
              </h2>
              <ul className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {service.benefits.map((b) => (
                  <li key={b} className="flex gap-3 leading-relaxed text-ink">
                    <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-lagoon/12 text-lagoon">
                      <Check className="size-4" aria-hidden />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {service.procedureSteps.length > 0 && (
            <section aria-labelledby="steps-heading">
              <h2 id="steps-heading" className="text-2xl font-semibold sm:text-3xl">
                Step by step
              </h2>
              <ol className="mt-8">
                {service.procedureSteps.map((step, i) => (
                  <li key={i} className="relative grid grid-cols-[2.75rem_1fr] gap-4 pb-8 last:pb-0">
                    {i < service.procedureSteps.length - 1 && <span className="absolute bottom-0 left-[1.375rem] top-11 w-px -translate-x-1/2 bg-line" aria-hidden />}
                    <span className="inline-flex size-11 items-center justify-center rounded-[999px_999px_0.6rem_0.6rem] bg-peacock font-display font-semibold text-white tabular">
                      {i + 1}
                    </span>
                    <p className="pt-2.5 text-lg leading-relaxed text-ink">{step}</p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {doctors.length > 0 && (
            <section aria-labelledby="doctors-heading">
              <h2 id="doctors-heading" className="text-2xl font-semibold sm:text-3xl">
                Who treats you
              </h2>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {doctors.slice(0, 4).map((d, i) => (
                  <li key={d.id} className="flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-white p-4">
                    <Avatar name={doctorName(d)} src={doctorPhoto(d, i)} size={56} />
                    <div className="min-w-0">
                      <p className="font-semibold text-ink">{doctorName(d)}</p>
                      <p className="truncate text-sm text-muted">{d.specialization}</p>
                      {service.bookable && (
                        <Link href={`/book?service=${service.id}&doctor=${d.id}`} className="mt-1 inline-block text-sm font-semibold text-peacock underline-offset-4 hover:underline">
                          Book with {doctorName(d).replace(/^Dr\.?\s+/i, "Dr. ")}
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {service.videos.length > 0 && (
            <section aria-labelledby="videos-heading">
              <h2 id="videos-heading" className="text-2xl font-semibold sm:text-3xl">
                Watch before you visit
              </h2>
              <div className="mt-6 grid gap-8 sm:grid-cols-2">
                {service.videos.map((v) => (
                  <VideoCard key={v.id} video={{ ...v, service: null }} sizes="(min-width: 640px) 50vw, 100vw" />
                ))}
              </div>
            </section>
          )}

          {service.reviews.length > 0 && (
            <section aria-labelledby="reviews-heading">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 id="reviews-heading" className="text-2xl font-semibold sm:text-3xl">
                  Patients who had this treatment
                </h2>
                <Link href={`/reviews?service=${service.slug}`} className="font-semibold text-peacock underline underline-offset-4">
                  All {summary.count} reviews
                </Link>
              </div>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2">
                {service.reviews.slice(0, 4).map((r) => (
                  <li key={r.id}>
                    <ReviewCard review={{ ...r, service: null }} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {service.faqs.length > 0 && (
            <section aria-labelledby="faq-heading">
              <h2 id="faq-heading" className="text-2xl font-semibold sm:text-3xl">
                Common questions
              </h2>
              <FaqList items={service.faqs} className="mt-4" />
            </section>
          )}
        </div>

        <aside aria-label="Book this treatment" className="lg:order-none">
          <div className="rounded-[1.25rem] border border-line bg-white p-6 shadow-soft lg:sticky lg:top-24">
            <p className="font-display text-xl font-semibold text-ink">{service.name}</p>
            <dl className="mt-4 space-y-3 text-sm">
              {price && (
                <div className="flex justify-between gap-4">
                  <dt className="text-muted">Price</dt>
                  <dd className="font-semibold text-ink tabular">{price}</dd>
                </div>
              )}
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Each sitting</dt>
                <dd className="flex items-center gap-1 font-semibold text-ink">
                  <Clock3 className="size-3.5" aria-hidden />
                  {durationLabel(service.durationMins)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 flex gap-2.5 rounded-xl bg-mist-2 p-3 text-sm leading-snug text-ink-soft">
              <FileText className="mt-0.5 size-4 shrink-0 text-peacock" aria-hidden />
              You get a written estimate before treatment starts. No surprises on the bill.
            </p>
            {service.bookable ? (
              <Link href={bookHref} className={buttonClass("accent", "lg", "mt-5 w-full")}>
                Book a visit
              </Link>
            ) : (
              <a href={links.tel} className={buttonClass("primary", "lg", "mt-5 w-full")}>
                Call to book
              </a>
            )}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <a href={links.tel} className={buttonClass("secondary", "sm", "w-full")}>
                <Phone className="size-3.5" aria-hidden />
                Call
              </a>
              <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm", "w-full")}>
                <MessageCircle className="size-3.5" aria-hidden />
                WhatsApp
              </a>
            </div>
          </div>
        </aside>
      </div>
      <CtaBand settings={settings} title={`Ready to talk about ${service.name.toLowerCase()}?`} lead="Book a consultation. Your dentist explains the options and the cost before anything begins." />
    </>
  );
}
