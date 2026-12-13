import Link from "next/link";
import { Check } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { PHOTO, serviceFallbackImage, unsplash } from "@/components/site/images";
import { ArchLines } from "@/components/site/section";
import { durationLabel } from "@/components/site/service-bits";
import { ArchImage } from "@/components/site/site-image";
import { VideoPlayer } from "@/components/site/video-card";
import type { WebsiteService, WebsiteVideo } from "@/server/site/queries";
import { Reveal } from "./reveal";

/** Root canal: the image stays pinned while the steps reveal one by one (desktop); a simple stack on phones. */
export function RctSpotlight({ service }: { service: WebsiteService }) {
  const steps = service.procedureSteps.slice(0, 6);
  return (
    <section aria-labelledby="rct-heading" className="relative overflow-x-clip py-20 text-white sm:py-28">
      <ArchLines className="pointer-events-none absolute -left-32 bottom-0 h-full text-white/[0.05]" />
      <div className="container-page relative grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <ArchImage
            src={service.imageUrl || unsplash(PHOTO.xray, 1000)}
            alt="Dentist reviewing a dental X-ray before a root canal"
            sizes="(min-width: 1024px) 32rem, 100vw"
            className="aspect-[4/5] w-full max-w-md"
          />
        </div>
        <div>
          <h2 id="rct-heading" className="text-3xl font-semibold tracking-[-0.03em] text-white sm:text-5xl sm:leading-[1.04]">
            {service.name}
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/80">{service.tagline || service.description.split("\n")[0]}</p>
          {steps.length > 0 && (
            <ol className="mt-10 max-w-xl">
              {steps.map((s, i) => (
                <Reveal as="li" key={i} delay={i * 80} className="grid grid-cols-[3rem_1fr] gap-4 border-t border-white/10 py-5">
                  <span className="font-display text-2xl font-semibold leading-none text-marigold tabular">{String(i + 1).padStart(2, "0")}</span>
                  <span className="text-[1.05rem] leading-relaxed text-white/85">{s}</span>
                </Reveal>
              ))}
            </ol>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-10 gap-y-4 border-t border-white/15 pt-7 text-sm text-white/70">
            <p>
              <span className="block font-display text-2xl font-semibold text-white">In writing</span>
              cost agreed before we start
            </p>
            <p>
              <span className="block font-display text-2xl font-semibold text-white">{durationLabel(service.durationMins)}</span>
              typical sitting
            </p>
          </div>
          <div className="mt-9 flex flex-wrap gap-3">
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

export function ImplantSpotlight({ service, video }: { service: WebsiteService; video: WebsiteVideo | null }) {
  return (
    <section aria-labelledby="implant-heading" className="py-20 sm:py-28">
      <div className="container-page grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <div>
          <h2 id="implant-heading" className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]">
            {service.name}
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-soft">{service.tagline || service.description.split("\n")[0]}</p>
          {service.benefits.length > 0 && (
            <ul className="mt-8 grid max-w-xl gap-x-6 gap-y-4 sm:grid-cols-2">
              {service.benefits.slice(0, 6).map((b, i) => (
                <Reveal as="li" key={b} delay={i * 60} className="flex gap-3 leading-snug text-ink">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-mist text-peacock">
                    <Check className="size-3.5" aria-hidden />
                  </span>
                  {b}
                </Reveal>
              ))}
            </ul>
          )}
          <div className="mt-9 flex flex-wrap items-center gap-4">
            <Link href={`/book?service=${service.id}`} className={buttonClass("accent", "lg")}>
              Book an implant consult
            </Link>
            <Link href={`/services/${service.slug}`} className="font-semibold text-peacock underline underline-offset-4">
              Read about implants
            </Link>
          </div>
          <p className="mt-4 text-sm text-muted">Your plan and estimate in writing before you decide</p>
        </div>
        <div className="relative">
          <ArchImage
            src={service.imageUrl || serviceFallbackImage(service)}
            alt="Model of a dental implant with its crown"
            sizes="(min-width: 1024px) 30rem, 100vw"
            className="mx-auto aspect-[4/5] w-full max-w-md shadow-lift lg:ml-auto"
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
