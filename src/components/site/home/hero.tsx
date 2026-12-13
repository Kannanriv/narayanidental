import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { SiteSettings } from "@/server/site/queries";
import heroSmile from "@/assets/hero-smile.jpg";
import { AccentText } from "./accent";
import type { ProofItem } from "./proof";
import { ProofStrip } from "./proof-strip";

const rise = (ms: number) => ({ animationDelay: `${ms}ms` });
const riseClass =
  "motion-safe:animate-[heroRise_0.9s_cubic-bezier(0.2,0.7,0.2,1)_both]";

/**
 * Full-screen photo hero. The site header floats over its top edge (see `data-hero-overlay` in globals.css), the
 * photo settles in from a slow zoom, and only three things sit on it: the headline, one line, one action.
 */
export function Hero({
  settings,
  proof,
}: {
  settings: SiteSettings;
  proof: ProofItem[];
}) {
  const custom = settings.heroImageUrl;
  return (
    <section
      data-hero-overlay
      aria-labelledby="hero-heading"
      className="bg-cream px-2 pt-2 sm:px-3 sm:pt-3"
    >
      <div className="relative isolate flex h-[calc(100svh-1rem)] min-h-[36rem] overflow-hidden rounded-[1.75rem] bg-ink sm:h-[calc(100svh-1.5rem)] sm:min-h-[40rem] sm:rounded-[2.5rem] lg:max-h-[62rem]">
        <div className="absolute inset-0 -z-20 lg:left-[16%] lg:[mask-image:linear-gradient(90deg,transparent,#000_24%)]">
          <Image
            src={custom || heroSmile}
            alt="A patient smiling in the dental chair"
            fill
            priority
            quality={90}
            sizes="(orientation: portrait) 155vh, 100vw"
            placeholder={custom ? "empty" : "blur"}
            className="object-cover object-[53%_40%] motion-safe:animate-[heroPhoto_2.4s_cubic-bezier(0.2,0.7,0.1,1)_both] sm:object-[70%_45%] lg:object-[60%_45%]"
          />
        </div>
        {/* Grade: dark from the left and the bottom so white type reads; the face stays clean */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,transparent_30%,rgb(20_26_42/0.88)_78%)] sm:hidden"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 hidden sm:block bg-[linear-gradient(90deg,rgb(20_26_42/0.78)_0%,rgb(20_26_42/0.45)_38%,rgb(20_26_42/0)_65%)]"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgb(20_26_42/0.55)_0%,rgb(20_26_42/0)_22%,rgb(20_26_42/0)_55%,rgb(20_26_42/0.7)_100%)]"
        />

        <div className="container-page relative flex w-full flex-col justify-end pb-24 sm:pb-16 lg:pb-20">
          <h1
            id="hero-heading"
            className={`max-w-[11ch] text-balance font-display text-[3rem] font-semibold leading-[0.98] tracking-[-0.045em] text-white sm:text-[4.75rem] lg:text-[5.75rem] xl:text-[6.25rem] ${riseClass}`}
            style={rise(450)}
          >
            <AccentText text={settings.heroTitle} tone="dark" />
          </h1>
          <p
            className={`mt-5 max-w-md text-lg leading-relaxed text-white/80 sm:text-xl ${riseClass}`}
            style={rise(600)}
          >
            {settings.heroSubtitle}
          </p>
          <div className={`mt-8 flex ${riseClass}`} style={rise(750)}>
            <Link
              href="/book"
              className="group inline-flex h-14 items-center gap-4 rounded-full bg-white pl-6 pr-2 font-semibold text-ink shadow-[0_10px_30px_-10px_rgb(0_0_0/0.5)] transition-colors hover:bg-enamel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Book a consultation
              <span className="grid size-10 place-items-center rounded-full bg-marigold text-ink transition-transform duration-300 group-hover:translate-x-0.5">
                <ArrowRight className="size-4" aria-hidden />
              </span>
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
