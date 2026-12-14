import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { PHOTO, unsplash } from "@/components/site/images";
import type { getStats, getWhyUsPoints } from "@/server/site/queries";
import { AccentText } from "./accent";
import { CountUp } from "./count-up";
import { Reveal } from "./reveal";

/** Why Narayani: a calm split (photo + reasons as a quiet list), then the clinic's numbers counting up once. */
export function WhyBand({
  points,
  stats,
  photo,
}: {
  points: Awaited<ReturnType<typeof getWhyUsPoints>>;
  stats: Awaited<ReturnType<typeof getStats>>;
  photo?: string | null;
}) {
  if (!points.length && !stats.length) return null;
  return (
    <section aria-labelledby="why-heading" className="py-20 sm:py-28">
      <div className="container-page grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[1.75rem] sm:aspect-[5/5] lg:aspect-[4/5]">
          <Image src={photo || unsplash(PHOTO.doctorFemale, 1000)} alt="A dentist at Narayani Dental Clinic" fill sizes="(min-width: 1024px) 34rem, 100vw" className="object-cover" />
          <span className="absolute bottom-4 left-4 rounded-full bg-white/75 px-3.5 py-1.5 text-sm font-medium text-ink backdrop-blur">Narayani Dental Clinic</span>
        </div>

        <div>
          <h2 id="why-heading" className="text-balance font-display text-4xl font-semibold leading-[1.04] tracking-[-0.035em] sm:text-[3.4rem]">
            <AccentText text="Why Hosur families *choose us*" />
          </h2>
          <p className="mt-5 max-w-lg text-lg leading-relaxed text-ink-soft">Specialist root canal and implant care, explained plainly and agreed in writing before we start.</p>

          {points.length > 0 && (
            <ul className="mt-9 max-w-xl">
              {points.slice(0, 3).map((p, i) => (
                <Reveal as="li" key={p.id} delay={i * 80} className="flex gap-4 border-b border-line py-5 last:border-0">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-cream-2 text-ink">
                    <Icon name={p.icon} className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold">{p.title}</h3>
                    <p className="mt-1 line-clamp-2 text-[0.95rem] leading-relaxed text-ink-soft">{p.description}</p>
                  </div>
                </Reveal>
              ))}
            </ul>
          )}
          <Link href="/why-narayani" className="mt-6 inline-flex items-center gap-1.5 font-semibold text-peacock underline-offset-4 hover:underline">
            How we work
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>

      {stats.length > 0 && (
        <div className="container-page mt-16 sm:mt-20">
          <dl className="grid grid-cols-2 gap-y-10 border-t border-line pt-10 lg:grid-cols-4">
            {stats.slice(0, 4).map((s) => (
              <div key={s.id} className="pr-4">
                <dd className="font-display text-5xl font-semibold tracking-[-0.04em] text-ink sm:text-6xl">
                  <CountUp value={s.value} />
                </dd>
                <dt className="mt-2 text-sm text-muted">{s.label}</dt>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
