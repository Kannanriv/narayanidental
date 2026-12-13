import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Phone } from "lucide-react";
import { PHOTO, unsplash } from "@/components/site/images";
import type { contactLinks, SiteSettings } from "@/server/site/queries";
import { AccentText } from "./accent";
import type { ProofItem } from "./proof";
import { ProofStrip } from "./proof-strip";

/** Close-up smile: a focal-point zoom of the smiling portrait, so the hero reads as one cinematic image. */
const SMILE = "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=2000&h=1250&fit=crop&crop=focalpoint&fp-x=0.47&fp-y=0.385&fp-z=2.6&q=80&auto=format";

export interface HeroStat {
  value: string;
  label: string;
}

const rise = (ms: number) => ({ animationDelay: `${ms}ms` });

/**
 * Cinematic hero: a full-bleed close-up smile in a rounded frame that settles in from a slow zoom, then the stats,
 * headline, actions and an implant card rise in over it. The proof strip (doctor, rating, years) follows below.
 */
export function Hero({
  settings,
  links,
  proof,
  stats,
  implantHref,
}: {
  settings: SiteSettings;
  links: ReturnType<typeof contactLinks>;
  proof: ProofItem[];
  stats: HeroStat[];
  implantHref: string | null;
}) {
  const riseClass = "motion-safe:animate-[heroRise_0.9s_cubic-bezier(0.2,0.7,0.2,1)_both]";
  return (
    <section aria-labelledby="hero-heading" className="bg-cream px-2 pt-2 sm:px-3 sm:pt-3">
      <div className="relative isolate flex min-h-[38rem] overflow-hidden rounded-[1.75rem] bg-ink sm:min-h-[44rem] sm:rounded-[2.5rem] lg:h-[calc(100svh-8.5rem)] lg:max-h-[56rem]">
        <Image
          src={settings.heroImageUrl || SMILE}
          alt="A wide, natural smile"
          fill
          priority
          sizes="100vw"
          className="-z-20 object-cover object-[50%_45%] motion-safe:animate-[heroPhoto_2.2s_cubic-bezier(0.2,0.7,0.1,1)_both]"
        />
        {/* Warm, dark grade so white type reads on any photo */}
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(28_39_64/0.45)_0%,rgb(28_39_64/0.2)_35%,rgb(20_24_36/0.88)_100%)]" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgb(20_24_36/0.72)_0%,rgb(20_24_36/0.25)_55%,transparent_80%)]" />
        <div aria-hidden className="absolute inset-0 -z-10 bg-[rgb(224_136_74/0.08)] mix-blend-soft-light" />

        <div className="container-page relative flex w-full flex-col justify-end gap-10 pb-8 pt-24 sm:pb-12 lg:grid lg:grid-cols-[9rem_1fr_17rem] lg:items-end lg:gap-10 lg:pb-14">
          {/* Stats column */}
          {stats.length > 0 && (
            <dl className={`order-3 flex gap-8 lg:order-none lg:flex-col lg:gap-7 lg:self-center ${riseClass}`} style={rise(900)}>
              {stats.map((s) => (
                <div key={s.label}>
                  <dd className="font-display text-2xl font-semibold tracking-tight text-white tabular sm:text-3xl">{s.value}</dd>
                  <dt className="mt-0.5 text-sm text-white/65">{s.label}</dt>
                </div>
              ))}
            </dl>
          )}

          <div>
            <h1
              id="hero-heading"
              className={`max-w-[14ch] text-balance font-display text-[2.7rem] font-semibold leading-[1] tracking-[-0.045em] text-white [text-shadow:0_2px_30px_rgb(20_24_36/0.35)] sm:text-[4.2rem] lg:text-[4.8rem] ${riseClass}`}
              style={rise(500)}
            >
              <AccentText text={settings.heroTitle} tone="dark" />
            </h1>
            <p className={`mt-6 max-w-lg text-lg leading-relaxed text-white/75 ${riseClass}`} style={rise(650)}>
              {settings.heroSubtitle}
            </p>
            <div className={`mt-8 flex flex-wrap items-center gap-3 ${riseClass}`} style={rise(780)}>
              <Link
                href="/book"
                className="group inline-flex h-14 items-center gap-4 rounded-full bg-enamel pl-6 pr-2 font-semibold text-ink transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Book a consultation
                <span className="grid size-10 place-items-center rounded-full bg-ink text-white transition-transform duration-300 group-hover:translate-x-0.5">
                  <ArrowRight className="size-4" aria-hidden />
                </span>
              </Link>
              <a
                href="#guide"
                className="inline-flex h-14 items-center rounded-full px-6 font-semibold text-white ring-1 ring-white/35 backdrop-blur-sm transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                Explore treatments
              </a>
            </div>
            <a
              href={links.tel}
              className={`mt-5 inline-flex items-center gap-2 text-sm font-semibold text-white/75 underline-offset-4 hover:text-white hover:underline ${riseClass}`}
              style={rise(860)}
            >
              <Phone className="size-4" aria-hidden />
              Prefer to talk? Call {settings.phone}
            </a>
          </div>

          {/* Implant card */}
          <div className={`hidden lg:block ${riseClass}`} style={rise(1000)}>
            <Link href={implantHref ?? "/services"} className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-ink ring-1 ring-white/10">
                <Image
                  src={unsplash(PHOTO.implant, 700)}
                  alt="Model of a dental implant beside natural teeth"
                  fill
                  sizes="17rem"
                  className="object-cover object-[60%_50%] transition-transform duration-700 group-hover:scale-105"
                />
                <span className="absolute left-3 top-3 rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white backdrop-blur">Implant care</span>
                <span className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-full bg-white/90 text-ink transition-transform group-hover:rotate-45">
                  <ArrowUpRight className="size-4" aria-hidden />
                </span>
              </div>
              <p className="mt-4 text-[0.95rem] leading-relaxed text-white/75">
                A titanium post and a natural-looking crown, planned on a 3D scan and placed by our implant specialist.
              </p>
            </Link>
          </div>
        </div>
      </div>

      {proof.length > 0 && (
        <div className="container-page pb-4 pt-6 sm:pt-8">
          <ProofStrip items={proof} />
        </div>
      )}
    </section>
  );
}
