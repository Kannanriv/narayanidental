import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { BeforeAfter } from "@/components/site/before-after";
import { FaqList, JsonLd, LocationBlock } from "@/components/site/blocks";
import { PHOTO, unsplash } from "@/components/site/images";
import { SectionHeading } from "@/components/site/section";
import { VideoCard, VideoPlayer } from "@/components/site/video-card";
import { AboutIntro } from "@/components/site/home/about-intro";
import { AccentText } from "@/components/site/home/accent";
import { CompareOptions } from "@/components/site/home/compare-options";
import { resolveConcern, toGuideService } from "@/components/site/home/guide";
import { COMPARISONS, CONCERNS, TOOTH_LAYERS, type ToothLayer } from "@/components/site/home/guide-content";
import { Hero } from "@/components/site/home/hero";
import { InstagramReels } from "@/components/site/home/instagram-reels";
import { DoctorCards, HomeCta, ReviewCards } from "@/components/site/home/people";
import { proofItems } from "@/components/site/home/proof";
import { Reveal } from "@/components/site/home/reveal";
import { ImplantSpotlight, RctSpotlight } from "@/components/site/home/spotlights";
import { StackCard } from "@/components/site/home/stack-card";
import { Statement } from "@/components/site/home/statement";
import floatChair from "@/assets/home/float-chair.jpg";
import floatGlasses from "@/assets/home/float-glasses.jpg";
import floatSmile from "@/assets/home/float-smile.jpg";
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
import { instagramHandle } from "@/lib/instagram";

export const revalidate = 300;

const TECH = /CBCT|microscope|3D|apex|rotary|autoclave/i;

export default async function HomePage() {
  const [settings, services, doctors, points, stats, reviews, summary, videos, gallery, faqs] = await Promise.all([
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
  const others = services.filter((s) => s.id !== rct?.id && s.id !== implant?.id);
  const featuredVideos = videos.filter((v) => v.youtubeId || v.fileUrl).slice(0, 4);
  const pair = gallery.find((g) => g.afterUrl);
  const homeFaqs = faqs.filter((f) => !f.serviceId).slice(0, 6);

  // Proof strip: lead specialist, rating, years, one technology line from the clinic's own why-us points.
  const lead = doctors[0];
  const aboutStat = stats.find((s) => /patient/i.test(s.label)) ?? stats[0];
  const yearsStat = stats.find((s) => /year/i.test(s.label));
  const maxYears = Math.max(0, ...doctors.map((d) => d.experienceYears));
  const proof = proofItems({
    doctor: lead ? { name: doctorName(lead), qualifications: lead.qualifications, registrationNo: lead.registrationNo, photoUrl: lead.photoUrl } : null,
    average: summary.average,
    count: summary.count,
    years: yearsStat ? { value: yearsStat.value, label: yearsStat.label } : maxYears ? { value: `${maxYears}+`, label: "Years of practice" } : null,
    techPoint: points.find((p) => TECH.test(p.title) || TECH.test(p.description))?.title ?? null,
  });


  // Interactive islands get price-free service data only.
  const guideServices = services.map(toGuideService);
  const concerns = CONCERNS.map((c) => resolveConcern(c, guideServices, pickService));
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
    <div className="bg-cream">
      <JsonLd data={dentistJsonLd(settings, summary, reviews)} />

      <Hero settings={settings} proof={proof} />

      {settings.instagramReels.length > 0 && (
        <StackCard tone="mist" first>
          <InstagramReels
            codes={settings.instagramReels}
            handle={instagramHandle(settings.instagramUrl)}
            profileUrl={settings.instagramUrl}
          />
        </StackCard>
      )}

      <StackCard tone="cream" first={settings.instagramReels.length === 0}>
        <Statement
          lines={[
            { words: "At Narayani we believe" },
            { words: "good dentistry starts", lead: "logo", indent: true },
            { words: "with listening", accent: true, trail: { img: floatSmile, alt: "A bright smile" } },
          ]}
          floats={[
            { img: floatChair, alt: "", at: "left-[24%] -top-6", size: "size-24 xl:size-28", depth: -40 },
            { img: unsplash(PHOTO.doctorFemale, 300), alt: "", at: "right-[4%] top-[22%]", size: "size-24 xl:size-28", depth: 60 },
            { img: floatGlasses, alt: "", at: "-left-6 top-[62%] xl:-left-16", size: "size-20 xl:size-24", depth: 30 },
          ]}
          aside="Specialist root canal and implant care in Hosur, with everyday dentistry for the whole family. You know your options and the cost before we begin."
          label="Book by phone"
          phone={settings.phone}
          tel={links.tel}
        />
      </StackCard>

      <StackCard tone="white">
        <AboutIntro stat={aboutStat ? { value: aboutStat.value, label: aboutStat.label } : null} />
      </StackCard>

      <StackCard tone="cream">
        <Reveal>
          <SymptomGuide concerns={concerns} />
        </Reveal>
      </StackCard>

      <StackCard tone="mist">
        <Reveal>
          <ToothExplorer layerLinks={layerLinks} />
        </Reveal>
      </StackCard>

      {rct && (
        <StackCard tone="dark">
          <RctSpotlight service={rct} />
        </StackCard>
      )}

      <StackCard tone="cream">
        <Reveal>
          <CompareOptions optionLinks={optionLinks} />
        </Reveal>
      </StackCard>

      {implant && (
        <StackCard tone="white">
          <ImplantSpotlight service={implant} video={videos.find((v) => v.serviceId === implant.id && v.youtubeId) ?? null} />
        </StackCard>
      )}

      <StackCard tone="mist">
        <VisitTimeline />
      </StackCard>

      {doctors.length > 0 && (
        <StackCard tone="cream">
          <DoctorCards doctors={doctors} />
        </StackCard>
      )}

      {(points.length > 0 || stats.length > 0) && (
        <StackCard tone="white">
          <WhyBand points={points} stats={stats} />
        </StackCard>
      )}

      {others.length > 0 && (
        <StackCard tone="dark">
          <TreatmentRail services={others} />
        </StackCard>
      )}

      {pair?.afterUrl && (
        <StackCard tone="mist">
          <section aria-labelledby="ba-heading" className="py-20 sm:py-28">
            <Reveal className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
              <div>
                <h2 id="ba-heading" className="text-balance font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[3.4rem]">
                  <AccentText text="Real results, *real patients*" />
                </h2>
                <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
                  Drag the handle to compare. Every photo in our gallery is from a patient treated here, shared with their consent.
                </p>
                <Link href="/gallery" className={buttonClass("primary", "md", "mt-8")}>
                  Open the smile gallery
                </Link>
              </div>
              <BeforeAfter before={pair.imageUrl} after={pair.afterUrl} title={pair.title} sizes="(min-width: 1024px) 38rem, 100vw" />
            </Reveal>
          </section>
        </StackCard>
      )}

      {reviews.length > 0 && (
        <StackCard tone="cream">
          <ReviewCards reviews={reviews} average={summary.average} count={summary.count} />
        </StackCard>
      )}

      {featuredVideos.length > 0 && (
        <StackCard tone="white">
          <section aria-labelledby="videos-heading">
            <Reveal className="container-page py-20 sm:py-28">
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
                  <VideoPlayer video={featuredVideos[0]} sizes="(min-width: 1024px) 45rem, 100vw" />
                  <h3 className="mt-4 text-xl font-semibold">{featuredVideos[0].title}</h3>
                  {featuredVideos[0].description && <p className="mt-1.5 max-w-2xl leading-relaxed text-ink-soft">{featuredVideos[0].description}</p>}
                </div>
                <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-1 lg:gap-6">
                  {featuredVideos.slice(1, 3).map((v) => (
                    <VideoCard key={v.id} video={v} sizes="(min-width: 1024px) 26rem, (min-width: 640px) 50vw, 100vw" />
                  ))}
                </div>
              </div>
            </Reveal>
          </section>
        </StackCard>
      )}

      {homeFaqs.length > 0 && (
        <StackCard tone="cream">
          <section aria-labelledby="faq-heading" className="py-20 sm:py-28">
            <Reveal className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
              <div>
                <h2 id="faq-heading" className="text-balance font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[3.4rem]">
                  <AccentText text="Questions people *ask us*" />
                </h2>
                <p className="mt-5 text-ink-soft">
                  Something else on your mind?{" "}
                  <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="font-semibold text-peacock underline underline-offset-4">
                    Ask on WhatsApp
                  </a>{" "}
                  or see{" "}
                  <Link href="/faq" className="font-semibold text-peacock underline underline-offset-4">
                    all FAQs
                  </Link>
                  .
                </p>
              </div>
              <FaqList items={homeFaqs} />
            </Reveal>
          </section>
        </StackCard>
      )}

      <StackCard tone="white" className="pb-8">
        <LocationBlock settings={settings} />
      </StackCard>

      <StackCard tone="copper" className="rounded-b-[1.75rem] sm:rounded-b-[2.75rem]">
        <HomeCta settings={settings} links={links} />
      </StackCard>
    </div>
  );
}
