import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { BeforeAfter } from "@/components/site/before-after";
import {
  CtaBand,
  DoctorProfile,
  FaqList,
  JsonLd,
  LocationBlock,
} from "@/components/site/blocks";
import { RatingBreakdown, ReviewScroller } from "@/components/site/reviews";
import { SectionHeading } from "@/components/site/section";
import { VideoCard, VideoPlayer } from "@/components/site/video-card";
import { AccentText } from "@/components/site/home/accent";
import { CompareOptions } from "@/components/site/home/compare-options";
import { resolveConcern, toGuideService } from "@/components/site/home/guide";
import {
  COMPARISONS,
  CONCERNS,
  TOOTH_LAYERS,
  type ToothLayer,
} from "@/components/site/home/guide-content";
import { Hero } from "@/components/site/home/hero";
import { proofItems } from "@/components/site/home/proof";
import { Reveal } from "@/components/site/home/reveal";
import {
  ImplantSpotlight,
  RctSpotlight,
} from "@/components/site/home/spotlights";
import { SymptomGuide } from "@/components/site/home/symptom-guide";
import { ToothExplorer } from "@/components/site/home/tooth-explorer";
import { TreatmentRail } from "@/components/site/home/treatment-rail";
import { VisitTimeline } from "@/components/site/home/visit-timeline";
import { WhyBand } from "@/components/site/home/why-band";
import {
  contactLinks,
  doctorName,
  getDoctors,
  getFaqs,
  getFeaturedReviews,
  getGallery,
  getReviewSummary,
  getSiteSettings,
  getStats,
  getVideos,
  getWebsiteServices,
  getWhyUsPoints,
  pickService,
} from "@/server/site/queries";
import { dentistJsonLd } from "@/server/site/seo";

export const revalidate = 300;

const TECH = /CBCT|microscope|3D|apex|rotary|autoclave/i;

export default async function HomePage() {
  const [
    settings,
    services,
    doctors,
    points,
    stats,
    reviews,
    summary,
    videos,
    gallery,
    faqs,
  ] = await Promise.all([
    getSiteSettings(),
    getWebsiteServices(),
    getDoctors(),
    getWhyUsPoints(),
    getStats(),
    getFeaturedReviews(8),
    getReviewSummary(),
    getVideos(),
    getGallery(),
    getFaqs(),
  ]);
  const links = contactLinks(settings);
  const rct = pickService(services, ["root-canal", "rct", "root canal"]);
  const implant = pickService(services, ["implant"]);
  const others = services.filter(
    (s) => s.id !== rct?.id && s.id !== implant?.id,
  );
  const featuredVideos = videos
    .filter((v) => v.youtubeId || v.fileUrl)
    .slice(0, 4);
  const pair = gallery.find((g) => g.afterUrl);
  const heroReview =
    reviews.find((r) => r.rating === 5 && r.text.length < 220) ?? reviews[0];
  const homeFaqs = faqs.filter((f) => !f.serviceId).slice(0, 6);

  // Proof strip: lead specialist, rating, years, one technology line from the clinic's own why-us points.
  const lead = doctors[0];
  const yearsStat = stats.find((s) => /year/i.test(s.label));
  const maxYears = Math.max(0, ...doctors.map((d) => d.experienceYears));
  const proof = proofItems({
    doctor: lead
      ? {
          name: doctorName(lead),
          qualifications: lead.qualifications,
          registrationNo: lead.registrationNo,
          photoUrl: lead.photoUrl,
        }
      : null,
    average: summary.average,
    count: summary.count,
    years: yearsStat
      ? { value: yearsStat.value, label: yearsStat.label }
      : maxYears
        ? { value: `${maxYears}+`, label: "Years of practice" }
        : null,
    techPoint:
      points.find((p) => TECH.test(p.title) || TECH.test(p.description))
        ?.title ?? null,
  });

  // Interactive islands get price-free service data only.
  const guideServices = services.map(toGuideService);
  const concerns = CONCERNS.map((c) =>
    resolveConcern(c, guideServices, pickService),
  );
  const linkFor = (hints: string[]) => {
    const s = pickService(guideServices, hints);
    return s ? `/services/${s.slug}` : undefined;
  };
  const layerLinks: Partial<Record<ToothLayer["id"], string>> = {};
  for (const l of TOOTH_LAYERS) {
    const href = l.link && linkFor(l.link.hints);
    if (href) layerLinks[l.id] = href;
  }
  const optionLinks: Record<string, string> = {};
  for (const c of COMPARISONS)
    c.options.forEach((o, i) => {
      const href = linkFor(o.hints);
      if (href) optionLinks[`${c.id}:${i}`] = href;
    });

  return (
    <>
      <JsonLd data={dentistJsonLd(settings, summary, reviews)} />

      <Hero
        settings={settings}
        links={links}
        proof={proof}
        heroReview={heroReview}
      />

      <Reveal>
        <SymptomGuide concerns={concerns} />
      </Reveal>

      <Reveal>
        <ToothExplorer layerLinks={layerLinks} />
      </Reveal>

      {rct && <RctSpotlight service={rct} />}

      <Reveal>
        <CompareOptions optionLinks={optionLinks} />
      </Reveal>

      {implant && (
        <div className="border-t border-line bg-white">
          <ImplantSpotlight
            service={implant}
            video={
              videos.find((v) => v.serviceId === implant.id && v.youtubeId) ??
              null
            }
          />
        </div>
      )}

      <VisitTimeline />

      {/* ───────── Specialists ───────── */}
      {doctors.length > 0 && (
        <section aria-labelledby="doctors-heading">
          <Reveal className="container-page py-16 sm:py-24">
            <SectionHeading
              id="doctors-heading"
              title={
                doctors.length === 1
                  ? "Your specialist"
                  : "Meet your specialists"
              }
              lead="The same doctor plans and carries out your treatment, sitting after sitting."
              action={
                <Link
                  href="/doctors"
                  className={buttonClass("secondary", "md")}
                >
                  All doctors
                </Link>
              }
            />
            <div className="mt-12 grid gap-14 lg:grid-cols-2 lg:gap-10">
              {doctors.slice(0, 2).map((d, i) => (
                <DoctorProfile key={d.id} doctor={d} index={i} />
              ))}
            </div>
          </Reveal>
        </section>
      )}

      <div className="border-t border-line bg-white">
        <WhyBand points={points} stats={stats} />
      </div>

      {/* ───────── Real results ───────── */}
      {pair?.afterUrl && (
        <section
          aria-labelledby="ba-heading"
          className="bg-mist-2 py-16 sm:py-24"
        >
          <Reveal className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
            <div>
              <h2
                id="ba-heading"
                className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]"
              >
                <AccentText text="Real results, *real patients*" />
              </h2>
              <p className="mt-4 max-w-md text-lg leading-relaxed text-ink-soft">
                Drag the handle to compare. Every photo in our gallery is from a
                patient treated here, shared with their consent.
              </p>
              <Link
                href="/gallery"
                className={buttonClass("primary", "md", "mt-8")}
              >
                Open the smile gallery
              </Link>
            </div>
            <BeforeAfter
              before={pair.imageUrl}
              after={pair.afterUrl}
              title={pair.title}
              sizes="(min-width: 1024px) 38rem, 100vw"
            />
          </Reveal>
        </section>
      )}

      {/* ───────── Reviews ───────── */}
      {reviews.length > 0 && (
        <section
          aria-labelledby="reviews-heading"
          className="overflow-hidden bg-ink py-16 text-white sm:py-24"
        >
          <div className="container-page grid gap-12 lg:grid-cols-[20rem_1fr] lg:gap-14">
            <div>
              <h2
                id="reviews-heading"
                className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl sm:leading-[1.04]"
              >
                In our patients&rsquo;{" "}
                <em className="font-accent font-normal italic tracking-normal text-marigold">
                  words
                </em>
              </h2>
              <RatingBreakdown summary={summary} tone="dark" className="mt-8" />
              <Link
                href="/reviews"
                className={buttonClass("outline-light", "md", "mt-8")}
              >
                Read all reviews
              </Link>
            </div>
            <div className="min-w-0 [&_figure]:border-transparent">
              <ReviewScroller reviews={reviews} />
            </div>
          </div>
        </section>
      )}

      <TreatmentRail services={others} />

      {/* ───────── Videos ───────── */}
      {featuredVideos.length > 0 && (
        <section
          aria-labelledby="videos-heading"
          className="border-t border-line"
        >
          <Reveal className="container-page py-16 sm:py-24">
            <SectionHeading
              id="videos-heading"
              title="See what happens in the chair"
              lead="Short videos that explain each treatment before you sit down for it."
              action={
                <Link href="/videos" className={buttonClass("secondary", "md")}>
                  Video library
                </Link>
              }
            />
            <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
              <div>
                <VideoPlayer
                  video={featuredVideos[0]}
                  sizes="(min-width: 1024px) 45rem, 100vw"
                />
                <h3 className="mt-4 text-xl font-semibold">
                  {featuredVideos[0].title}
                </h3>
                {featuredVideos[0].description && (
                  <p className="mt-1.5 max-w-2xl leading-relaxed text-ink-soft">
                    {featuredVideos[0].description}
                  </p>
                )}
              </div>
              <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-1 lg:gap-6">
                {featuredVideos.slice(1, 3).map((v) => (
                  <VideoCard
                    key={v.id}
                    video={v}
                    sizes="(min-width: 1024px) 26rem, (min-width: 640px) 50vw, 100vw"
                  />
                ))}
              </div>
            </div>
          </Reveal>
        </section>
      )}

      {/* ───────── FAQ ───────── */}
      {homeFaqs.length > 0 && (
        <section
          aria-labelledby="faq-heading"
          className="border-t border-line py-16 sm:py-24"
        >
          <Reveal className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <h2
                id="faq-heading"
                className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]"
              >
                <AccentText text="Questions people *ask us*" />
              </h2>
              <p className="mt-4 text-ink-soft">
                Something else on your mind?{" "}
                <a
                  href={links.whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-peacock underline underline-offset-4"
                >
                  Ask on WhatsApp
                </a>{" "}
                or see{" "}
                <Link
                  href="/faq"
                  className="font-semibold text-peacock underline underline-offset-4"
                >
                  all FAQs
                </Link>
                .
              </p>
            </div>
            <FaqList items={homeFaqs} />
          </Reveal>
        </section>
      )}

      <div className="border-t border-line bg-mist-2">
        <LocationBlock settings={settings} />
      </div>
      <div className="pt-16 sm:pt-24">
        <CtaBand settings={settings} />
      </div>
    </>
  );
}
