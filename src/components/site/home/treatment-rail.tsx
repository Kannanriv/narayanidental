import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { serviceFallbackImage } from "@/components/site/images";
import { durationLabel } from "@/components/site/service-bits";
import type { WebsiteService } from "@/server/site/queries";
import { AccentText } from "./accent";

/** Treatments as large editorial rows on dark: name and line on the left, a photo on the right that warms on hover. */
export function TreatmentRail({ services }: { services: WebsiteService[] }) {
  if (!services.length) return null;
  return (
    <section aria-labelledby="more-heading" className="py-20 sm:py-28">
      <div className="container-page">
        <div className="mx-auto max-w-2xl text-center">
          <h2 id="more-heading" className="text-balance font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] text-white sm:text-6xl">
            <AccentText text="Care for *every smile*" tone="dark" />
          </h2>
          <p className="mt-5 text-lg leading-relaxed text-white/65">From check-ups to cosmetic work, everyday dentistry with the same specialist care.</p>
        </div>

        <ul className="mt-14 border-t border-white/10 sm:mt-20">
          {services.map((s) => (
            <li key={s.id} className="border-b border-white/10">
              <Link
                href={`/services/${s.slug}`}
                className="group grid grid-cols-[1fr_auto] items-center gap-6 py-6 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:py-8"
              >
                <div>
                  <h3 className="flex items-center gap-3 font-display text-2xl font-medium tracking-[-0.02em] text-white transition-transform duration-500 group-hover:translate-x-1 sm:text-[2.1rem]">
                    {s.name}
                    <ArrowUpRight className="size-5 text-marigold opacity-0 transition-all duration-300 group-hover:opacity-100" aria-hidden />
                  </h3>
                  <p className="mt-2 max-w-xl text-[0.95rem] leading-relaxed text-white/55">
                    {s.tagline || `${durationLabel(s.durationMins)} per sitting`}
                    {s.tagline && <span className="text-white/35"> · {durationLabel(s.durationMins)} per sitting</span>}
                  </p>
                </div>
                <div className="relative hidden h-24 w-40 overflow-hidden rounded-2xl sm:block lg:h-28 lg:w-48">
                  <Image
                    src={s.imageUrl || serviceFallbackImage(s)}
                    alt=""
                    fill
                    sizes="12rem"
                    className="object-cover opacity-80 grayscale-[35%] transition duration-700 group-hover:scale-105 group-hover:opacity-100 group-hover:grayscale-0"
                  />
                </div>
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-10 text-center">
          <Link href="/services" className="inline-flex h-12 items-center rounded-full px-6 font-semibold text-white ring-1 ring-white/30 hover:bg-white/10">
            All treatments
          </Link>
        </div>
      </div>
    </section>
  );
}
