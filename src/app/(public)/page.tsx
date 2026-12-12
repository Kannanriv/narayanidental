import Link from "next/link";
import { CalendarCheck2, Check, ChevronRight, Phone, Smile, Sparkles, Stethoscope, Zap } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Stars } from "@/components/ui/misc";
import { BeforeAfter } from "@/components/site/before-after";
import { CtaBand, DoctorProfile, FaqList, JsonLd, LocationBlock } from "@/components/site/blocks";
import { PHOTO, serviceFallbackImage, unsplash } from "@/components/site/images";
import { RatingBreakdown, ReviewScroller, SOURCE_LABEL } from "@/components/site/reviews";
import { ArchLines, SectionHeading } from "@/components/site/section";
import { durationLabel, priceFromLabel } from "@/components/site/service-bits";
import { ArchImage } from "@/components/site/site-image";
import { VideoCard, VideoPlayer } from "@/components/site/video-card";
import { cn } from "@/lib/utils";
import {
  contactLinks,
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
  type WebsiteService,
  type WebsiteVideo,
} from "@/server/site/queries";
import { dentistJsonLd } from "@/server/site/seo";

export const revalidate = 300;

const CONCERNS = [
  {
    say: "My tooth hurts",
    detail: "Throbbing pain, sensitivity to hot or cold, or a swollen gum.",
    hints: ["root-canal", "rct", "root canal"],
    fallback: "Root canal treatment",
    Icon: Zap,
  },
  {
    say: "I've lost a tooth",
    detail: "A gap, a loose denture, or a tooth that has to come out.",
    hints: ["implant"],
    fallback: "Dental implants",
    Icon: Sparkles,
  },
  {
    say: "My teeth are crooked",
    detail: "Crowding, gaps or a bite that doesn't meet, at any age.",
    hints: ["aligner", "brace", "ortho"],
    fallback: "Braces and aligners",
    Icon: Smile,
  },
  {
    say: "I'm due a check-up",
    detail: "Cleaning, polishing and an honest look at every tooth.",
    hints: ["scaling", "clean", "check", "consult"],
    fallback: "Check-up and cleaning",
    Icon: Stethoscope,
  },
];

const VISIT_STEPS = [
  { title: "Book a time", text: "Pick a slot online in about a minute, or call us. We confirm by SMS." },
  { title: "Examination and X-ray", text: "Your dentist checks every tooth and takes a digital X-ray if it's needed." },
  { title: "A written plan and estimate", text: "You get the options, the number of sittings and the cost in writing before anything starts." },
  { title: "Treatment and follow-up", text: "Treatment at a pace that suits you, with reminders for every next sitting and check-up." },
];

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
  const yearsStat = stats.find((s) => /year/i.test(s.label));
  const maxYears = Math.max(0, ...doctors.map((d) => d.experienceYears));
  const years = yearsStat?.value ?? (maxYears ? `${maxYears}+` : null);
  const featuredVideos = videos.filter((v) => v.youtubeId || v.fileUrl).slice(0, 4);
  const pair = gallery.find((g) => g.afterUrl);
  const heroReview = reviews.find((r) => r.rating === 5 && r.text.length < 220) ?? reviews[0];
  const homeFaqs = faqs.filter((f) => !f.serviceId).slice(0, 6);

  return (
    <>
      <JsonLd data={dentistJsonLd(settings, summary, reviews)} />

      {/* ───────── Hero ───────── */}
      <section aria-labelledby="hero-heading" className="relative overflow-hidden">
        <ArchLines className="pointer-events-none absolute -right-40 top-0 hidden h-[115%] text-peacock/[0.07] lg:block" />
        <div className="container-page relative grid items-center gap-12 pb-16 pt-10 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pb-24 lg:pt-16">
          <div>
            <h1
              id="hero-heading"
              className="animate-rise text-[2.55rem] font-semibold leading-[1.02] tracking-[-0.035em] sm:text-6xl lg:text-[4.1rem]"
            >
              {settings.heroTitle}
            </h1>
            <p className="mt-6 max-w-xl animate-rise text-lg leading-relaxed text-ink-soft [animation-delay:120ms] sm:text-xl">{settings.heroSubtitle}</p>
            <div className="mt-8 flex animate-rise flex-wrap gap-3 [animation-delay:220ms]">
              <Link href="/book" className={buttonClass("accent", "lg")}>
                <CalendarCheck2 className="size-5" aria-hidden />
                Book a visit
              </Link>
              <a href={links.tel} className={buttonClass("secondary", "lg")}>
                <Phone className="size-4" aria-hidden />
                Call {settings.phone}
              </a>
            </div>
            <dl className="mt-10 grid max-w-xl animate-rise grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6 [animation-delay:320ms] sm:grid-cols-3">
              {summary.count > 0 && (
                <div>
                  <dt className="sr-only">Patient rating</dt>
                  <dd>
                    <span className="flex items-center gap-2 font-display text-2xl font-semibold text-ink tabular">
                      {summary.average.toFixed(1)}
                      <Stars rating={summary.average} size={15} />
                    </span>
                    <Link href="/reviews" className="mt-0.5 block text-sm text-muted underline-offset-4 hover:text-peacock hover:underline">
                      {summary.count} patient reviews
                    </Link>
                  </dd>
                </div>
              )}
              {years && (
                <div>
                  <dt className="sr-only">Experience</dt>
                  <dd>
                    <span className="block font-display text-2xl font-semibold text-ink tabular">{years}</span>
                    <span className="mt-0.5 block text-sm text-muted">{yearsStat?.label ?? "Years of practice"}</span>
                  </dd>
                </div>
              )}
              <div className="col-span-2 sm:col-span-1">
                <dt className="sr-only">Location</dt>
                <dd>
                  <span className="block font-display text-lg font-semibold leading-snug text-ink">{settings.landmark}</span>
                  <a href={links.mapLink} target="_blank" rel="noopener noreferrer" className="mt-0.5 block text-sm text-muted underline-offset-4 hover:text-peacock hover:underline">
                    {settings.city}, get directions
                  </a>
                </dd>
              </div>
            </dl>
          </div>

          {/* Arch composition */}
          <div className="relative mx-auto w-full max-w-[34rem] lg:mr-0">
            <div className="relative ml-auto w-[80%] animate-rise [animation-delay:80ms]">
              <ArchImage
                src={settings.heroImageUrl || unsplash(PHOTO.dentistPatient, 1100)}
                alt="A dentist at Narayani Dental Clinic talking a patient through her treatment"
                sizes="(min-width: 1024px) 28rem, 80vw"
                priority
                className="aspect-[4/5] w-full shadow-lift"
              />
            </div>
            <div className="absolute bottom-[-6%] left-0 w-[42%] animate-rise [animation-delay:260ms]">
              <ArchImage
                src={unsplash(PHOTO.clinicB, 600)}
                alt="A treatment room at the clinic"
                sizes="(min-width: 1024px) 14rem, 42vw"
                className="aspect-[3/4] w-full ring-[6px] ring-enamel"
              />
            </div>
            {heroReview && (
              <figure className="absolute left-0 top-[8%] w-[62%] max-w-[17rem] animate-rise rounded-2xl bg-white p-4 shadow-lift [animation-delay:420ms] sm:-left-6">
                <Stars rating={heroReview.rating} size={14} />
                <blockquote className="mt-2 line-clamp-3 text-sm leading-snug text-ink">“{heroReview.text}”</blockquote>
                <figcaption className="mt-2 text-xs text-muted">
                  {heroReview.authorName}, via {SOURCE_LABEL[heroReview.source] ?? heroReview.source}
                </figcaption>
              </figure>
            )}
          </div>
        </div>
      </section>

      {/* ───────── What brings you in ───────── */}
      <section aria-labelledby="concern-heading" className="container-page pb-16 sm:pb-24">
        <h2 id="concern-heading" className="text-2xl font-semibold sm:text-3xl">
          What brings you in?
        </h2>
        <ul className="mt-6 grid overflow-hidden rounded-[1.25rem] border border-line bg-white sm:grid-cols-2 lg:grid-cols-4">
          {CONCERNS.map((c, i) => {
            const svc = pickService(services, c.hints);
            return (
              <li key={c.say} className={cn("border-line", i > 0 && "border-t sm:border-t-0", i % 2 === 1 && "sm:border-l", i >= 2 && "sm:border-t lg:border-t-0", i > 0 && "lg:border-l")}>
                <Link href={svc ? `/book?service=${svc.id}` : "/book"} className="group flex h-full flex-col p-6 transition-colors hover:bg-mist-2">
                  <c.Icon className="size-6 text-peacock" aria-hidden />
                  <span className="mt-5 font-display text-xl font-semibold text-ink">{c.say}</span>
                  <span className="mt-1.5 text-[0.95rem] leading-relaxed text-ink-soft">{c.detail}</span>
                  <span className="mt-5 inline-flex items-center gap-1 pt-1 text-sm font-semibold text-peacock">
                    Book {(svc?.name ?? c.fallback).toLowerCase()}
                    <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* ───────── Root canal spotlight (dark) ───────── */}
      {rct && <RctSpotlight service={rct} />}

      {/* ───────── Implant spotlight (light, reversed) ───────── */}
      {implant && <ImplantSpotlight service={implant} video={videos.find((v) => v.serviceId === implant.id && v.youtubeId) ?? null} />}

      {/* ───────── Other treatments ───────── */}
      {others.length > 0 && (
        <section aria-labelledby="more-heading" className="container-page py-16 sm:py-24">
          <SectionHeading
            id="more-heading"
            title="Everything else your family needs"
            lead="From a child's first visit to dentures for grandparents, under one roof."
            action={
              <Link href="/services" className={buttonClass("secondary", "md")}>
                All treatments
              </Link>
            }
          />
          <ul className="mt-10 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {others.slice(0, 9).map((s) => (
              <li key={s.id} className="border-t border-line">
                <Link href={`/services/${s.slug}`} className="group flex gap-4 py-5">
                  <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-mist text-peacock">
                    <Icon name={s.icon} className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-lg font-semibold text-ink group-hover:text-peacock">{s.name}</span>
                    {s.tagline && <span className="mt-0.5 block text-sm leading-relaxed text-ink-soft">{s.tagline}</span>}
                    {priceFromLabel(s.priceFrom) && <span className="mt-1.5 block text-sm font-semibold text-ink tabular">{priceFromLabel(s.priceFrom)}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ───────── Why Narayani ───────── */}
      {(points.length > 0 || stats.length > 0) && (
        <section aria-labelledby="why-heading" className="bg-mist-2 py-16 sm:py-24">
          <div className="container-page grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <div>
              <SectionHeading
                id="why-heading"
                title="Why Hosur families choose Narayani"
                lead="Specialist root canal and implant care, explained plainly and priced in writing."
              />
              {stats.length > 0 && (
                <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-[1.25rem] bg-line">
                  {stats.slice(0, 4).map((s) => (
                    <div key={s.id} className="bg-white p-5">
                      <dt className="text-sm text-muted">{s.label}</dt>
                      <dd className="mt-1 font-display text-3xl font-semibold text-peacock tabular">{s.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <Link href="/why-narayani" className={buttonClass("primary", "md", "mt-8")}>
                How we work
              </Link>
            </div>
            <ul className="grid gap-x-10 sm:grid-cols-2">
              {points.slice(0, 6).map((p) => (
                <li key={p.id} className="border-t border-line py-6">
                  <Icon name={p.icon} className="size-6 text-peacock" />
                  <h3 className="mt-3 text-lg font-semibold">{p.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-ink-soft">{p.description}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* ───────── Doctors ───────── */}
      {doctors.length > 0 && (
        <section aria-labelledby="doctors-heading" className="container-page py-16 sm:py-24">
          <SectionHeading
            id="doctors-heading"
            title={doctors.length === 1 ? "Your dentist" : "The dentists you'll see"}
            lead="The same doctor plans and carries out your treatment, sitting after sitting."
            action={
              <Link href="/doctors" className={buttonClass("secondary", "md")}>
                All doctors
              </Link>
            }
          />
          <div className="mt-12 grid gap-14 lg:grid-cols-2 lg:gap-10">
            {doctors.slice(0, 2).map((d, i) => (
              <DoctorProfile key={d.id} doctor={d} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* ───────── Reviews ───────── */}
      {reviews.length > 0 && (
        <section aria-labelledby="reviews-heading" className="overflow-hidden bg-ink py-16 text-white sm:py-24">
          <div className="container-page grid gap-12 lg:grid-cols-[20rem_1fr] lg:gap-14">
            <div>
              <h2 id="reviews-heading" className="text-3xl font-semibold text-white sm:text-[2.5rem] sm:leading-[1.1]">
                In our patients&rsquo; words
              </h2>
              <RatingBreakdown summary={summary} tone="dark" className="mt-8" />
              <Link href="/reviews" className={buttonClass("outline-light", "md", "mt-8")}>
                Read all reviews
              </Link>
            </div>
            <div className="min-w-0 [&_figure]:border-transparent">
              <ReviewScroller reviews={reviews} />
            </div>
          </div>
        </section>
      )}

      {/* ───────── Videos ───────── */}
      {featuredVideos.length > 0 && (
        <section aria-labelledby="videos-heading" className="container-page py-16 sm:py-24">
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
        </section>
      )}

      {/* ───────── Before / after teaser ───────── */}
      {pair?.afterUrl && (
        <section aria-labelledby="ba-heading" className="bg-mist-2 py-16 sm:py-24">
          <div className="container-page grid items-center gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
            <div>
              <SectionHeading id="ba-heading" title="Real results from this clinic" lead="Drag the handle to compare. Every photo in our gallery is from a patient treated here, shared with their consent." />
              <Link href="/gallery" className={buttonClass("primary", "md", "mt-8")}>
                Open the smile gallery
              </Link>
            </div>
            <BeforeAfter before={pair.imageUrl} after={pair.afterUrl} title={pair.title} sizes="(min-width: 1024px) 38rem, 100vw" />
          </div>
        </section>
      )}

      {/* ───────── How a visit works ───────── */}
      <section aria-labelledby="visit-heading" className="container-page py-16 sm:py-24">
        <SectionHeading id="visit-heading" title="How your first visit works" lead="No surprises: you know the plan and the cost before treatment begins." />
        <ol className="mt-12 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {VISIT_STEPS.map((s, i) => (
            <li key={s.title} className="relative">
              <div className="flex items-center gap-4">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[999px_999px_0.6rem_0.6rem] bg-peacock font-display text-lg font-semibold text-white tabular">
                  {i + 1}
                </span>
                {i < VISIT_STEPS.length - 1 && <span className="hidden h-px flex-1 bg-line lg:block" aria-hidden />}
              </div>
              <h3 className="mt-5 text-lg font-semibold">{s.title}</h3>
              <p className="mt-1.5 leading-relaxed text-ink-soft">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ───────── FAQ ───────── */}
      {homeFaqs.length > 0 && (
        <section aria-labelledby="faq-heading" className="border-t border-line py-16 sm:py-24">
          <div className="container-page grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <SectionHeading id="faq-heading" title="Questions patients ask us" />
              <p className="mt-4 text-ink-soft">
                Something else on your mind?{" "}
                <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="font-semibold text-peacock underline underline-offset-4">
                  Ask on WhatsApp
                </a>{" "}
                or see <Link href="/faq" className="font-semibold text-peacock underline underline-offset-4">all FAQs</Link>.
              </p>
            </div>
            <FaqList items={homeFaqs} />
          </div>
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

function RctSpotlight({ service }: { service: WebsiteService }) {
  const price = priceFromLabel(service.priceFrom);
  const steps = service.procedureSteps.slice(0, 4);
  return (
    <section aria-labelledby="rct-heading" className="relative overflow-hidden bg-ink py-16 text-white sm:py-24">
      <ArchLines className="pointer-events-none absolute -left-32 bottom-0 h-full text-white/[0.05]" />
      <div className="container-page relative grid items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <ArchImage
          src={service.imageUrl || unsplash(PHOTO.xray, 1000)}
          alt="Dentist reviewing a dental X-ray before a root canal"
          sizes="(min-width: 1024px) 32rem, 100vw"
          className="aspect-[4/5] w-full max-w-md"
        />
        <div>
          <h2 id="rct-heading" className="text-3xl font-semibold text-white sm:text-5xl sm:leading-[1.05]">
            {service.name}
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/80">{service.tagline || service.description.split("\n")[0]}</p>
          {steps.length > 0 && (
            <ol className="mt-8 max-w-xl space-y-4">
              {steps.map((s, i) => (
                <li key={i} className="grid grid-cols-[2rem_1fr] gap-3">
                  <span className="font-display text-lg font-semibold text-marigold tabular">{i + 1}</span>
                  <span className="leading-relaxed text-white/85">{s}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/15 pt-6 text-sm text-white/70">
            {price && (
              <p>
                <span className="block font-display text-2xl font-semibold text-white tabular">{price.replace("from ", "")}</span>
                starting price per tooth
              </p>
            )}
            <p>
              <span className="block font-display text-2xl font-semibold text-white">{durationLabel(service.durationMins)}</span>
              typical sitting
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={`/book?service=${service.id}`} className={buttonClass("accent", "lg")}>
              Book a root canal consult
            </Link>
            <Link href={`/services/${service.slug}`} className={buttonClass("outline-light", "lg")}>
              How it works
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function ImplantSpotlight({ service, video }: { service: WebsiteService; video: WebsiteVideo | null }) {
  const price = priceFromLabel(service.priceFrom);
  return (
    <section aria-labelledby="implant-heading" className="py-16 sm:py-24">
      <div className="container-page grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <div>
          <h2 id="implant-heading" className="text-3xl font-semibold sm:text-5xl sm:leading-[1.05]">
            {service.name}
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">{service.tagline || service.description.split("\n")[0]}</p>
          {service.benefits.length > 0 && (
            <ul className="mt-8 grid max-w-xl gap-3 sm:grid-cols-2">
              {service.benefits.slice(0, 6).map((b) => (
                <li key={b} className="flex gap-2.5 leading-snug text-ink">
                  <Check className="mt-0.5 size-5 shrink-0 text-lagoon" aria-hidden />
                  {b}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link href={`/book?service=${service.id}`} className={buttonClass("accent", "lg")}>
              Book an implant consult
            </Link>
            <Link href={`/services/${service.slug}`} className="font-semibold text-peacock underline underline-offset-4">
              Read about implants
            </Link>
            {price && <span className="text-sm text-muted tabular">Implants {price}, estimate in writing</span>}
          </div>
        </div>
        <div className="relative">
          <ArchImage
            src={service.imageUrl || serviceFallbackImage(service)}
            alt="Model of a dental implant with its crown"
            sizes="(min-width: 1024px) 30rem, 100vw"
            className="mx-auto aspect-[4/5] w-full max-w-md lg:ml-auto"
          />
          {video?.youtubeId && (
            <div className="relative -mt-24 ml-auto w-[78%] max-w-sm rounded-[1.25rem] bg-white p-2 shadow-lift sm:-mt-28">
              <VideoPlayer video={video} sizes="24rem" />
              <p className="px-2 pb-1 pt-2 text-sm font-semibold text-ink">{video.title}</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
