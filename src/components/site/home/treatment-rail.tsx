import Link from "next/link";
import { Clock3 } from "lucide-react";
import { serviceFallbackImage } from "@/components/site/images";
import { durationLabel } from "@/components/site/service-bits";
import { ArchImage } from "@/components/site/site-image";
import type { WebsiteService } from "@/server/site/queries";
import { AccentText } from "./accent";
import { RailControls } from "./rail-controls";

/** A swipeable row of treatment cards (server-rendered; only the arrow buttons are client code). */
export function TreatmentRail({ services }: { services: WebsiteService[] }) {
  if (!services.length) return null;
  return (
    <section aria-labelledby="more-heading" className="overflow-hidden py-16 sm:py-24">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 id="more-heading" className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]">
              <AccentText text="Care for the *whole family*" />
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-soft">Everyday dentistry, done with the same specialist care.</p>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/services" className="font-semibold text-peacock underline-offset-4 hover:underline">
              All treatments
            </Link>
            <RailControls target="treatment-rail" label="treatments" />
          </div>
        </div>

        <ul
          id="treatment-rail"
          className="scrollbar-none -mx-4 mt-10 flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth px-4 pb-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8"
        >
          {services.map((s) => (
            <li key={s.id} className="w-[72%] shrink-0 snap-start sm:w-[44%] lg:w-[23.5%]">
              <Link href={`/services/${s.slug}`} className="group block">
                <ArchImage
                  src={s.imageUrl || serviceFallbackImage(s)}
                  alt=""
                  sizes="(min-width: 1024px) 18rem, (min-width: 640px) 44vw, 72vw"
                  className="aspect-[4/5] w-full"
                  imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                />
                <h3 className="mt-4 font-display text-lg font-semibold text-ink group-hover:text-peacock">{s.name}</h3>
                {s.tagline && <p className="mt-1 line-clamp-2 text-[0.95rem] leading-relaxed text-ink-soft">{s.tagline}</p>}
                <p className="mt-2 inline-flex items-center gap-1 text-sm text-muted">
                  <Clock3 className="size-3.5" aria-hidden />
                  {durationLabel(s.durationMins)} per sitting
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
