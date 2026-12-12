import Link from "next/link";
import { ArrowDown, CalendarCheck2, Phone } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Stars } from "@/components/ui/misc";
import { PHOTO, unsplash } from "@/components/site/images";
import { SOURCE_LABEL } from "@/components/site/reviews";
import { ArchLines } from "@/components/site/section";
import { ArchImage } from "@/components/site/site-image";
import type { contactLinks, SiteSettings, WebsiteReview } from "@/server/site/queries";
import { AccentText } from "./accent";
import type { ProofItem } from "./proof";
import { ProofStrip } from "./proof-strip";

export function Hero({
  settings,
  links,
  proof,
  heroReview,
}: {
  settings: SiteSettings;
  links: ReturnType<typeof contactLinks>;
  proof: ProofItem[];
  heroReview: WebsiteReview | undefined;
}) {
  return (
    <section aria-labelledby="hero-heading" className="relative overflow-hidden">
      {/* Soft navy wash behind the composition, the only "gradient" on the page */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[78%] bg-[radial-gradient(60%_70%_at_85%_20%,rgb(45_62_97/0.07),transparent_70%)]" />
      <ArchLines className="pointer-events-none absolute -right-40 top-0 hidden h-[115%] text-peacock/[0.06] lg:block" />

      <div className="container-page relative grid items-center gap-12 pb-10 pt-10 sm:pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-12 lg:pb-14 lg:pt-20">
        <div>
          <h1
            id="hero-heading"
            className="animate-rise text-balance text-[2.7rem] font-semibold leading-[0.98] tracking-[-0.04em] text-ink sm:text-[4.1rem] lg:text-[4.9rem]"
          >
            <AccentText text={settings.heroTitle} />
          </h1>
          <p className="mt-7 max-w-xl animate-rise text-lg leading-relaxed text-ink-soft [animation-delay:120ms] sm:text-xl">{settings.heroSubtitle}</p>
          <div className="mt-9 flex animate-rise flex-wrap items-center gap-3 [animation-delay:220ms]">
            <Link href="/book" className={buttonClass("accent", "lg", "shadow-[0_12px_30px_-12px_rgb(224_136_74/0.7)]")}>
              <CalendarCheck2 className="size-5" aria-hidden />
              Book a consultation
            </Link>
            <a href="#guide" className={buttonClass("secondary", "lg")}>
              Explore treatments
              <ArrowDown className="size-4" aria-hidden />
            </a>
          </div>
          <a
            href={links.tel}
            className="mt-6 inline-flex animate-rise items-center gap-2 text-sm font-semibold text-ink-soft underline-offset-4 [animation-delay:300ms] hover:text-peacock hover:underline"
          >
            <Phone className="size-4" aria-hidden />
            Prefer to talk? Call {settings.phone}
          </a>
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
              imgClassName="motion-safe:animate-[heroZoom_1.8s_cubic-bezier(0.2,0.7,0.1,1)_both]"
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
            <figure className="absolute left-0 top-[8%] w-[62%] max-w-[17rem] animate-rise rounded-2xl bg-white/95 p-4 shadow-lift backdrop-blur [animation-delay:420ms] sm:-left-6">
              <Stars rating={heroReview.rating} size={14} />
              <blockquote className="mt-2 line-clamp-3 text-sm leading-snug text-ink">“{heroReview.text}”</blockquote>
              <figcaption className="mt-2 text-xs text-muted">
                {heroReview.authorName}, via {SOURCE_LABEL[heroReview.source] ?? heroReview.source}
              </figcaption>
            </figure>
          )}
        </div>
      </div>

      <div className="container-page relative animate-rise pb-14 [animation-delay:360ms] sm:pb-20">
        <ProofStrip items={proof} />
      </div>
    </section>
  );
}
