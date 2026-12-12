import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import type { getStats, getWhyUsPoints } from "@/server/site/queries";
import { AccentText } from "./accent";
import { CountUp } from "./count-up";
import { Reveal } from "./reveal";

/** Why Narayani: the clinic's numbers (counting up once) and its reasons, with the way to the full page. */
export function WhyBand({
  points,
  stats,
}: {
  points: Awaited<ReturnType<typeof getWhyUsPoints>>;
  stats: Awaited<ReturnType<typeof getStats>>;
}) {
  if (!points.length && !stats.length) return null;
  return (
    <section aria-labelledby="why-heading" className="py-16 sm:py-24">
      <div className="container-page">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <h2 id="why-heading" className="text-3xl font-semibold tracking-[-0.03em] sm:text-5xl sm:leading-[1.04]">
              <AccentText text="Why Hosur families *choose* Narayani" />
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-soft">Specialist root canal and implant care, explained plainly and agreed in writing.</p>
          </div>
          <Link href="/why-narayani" className="inline-flex items-center gap-1.5 font-semibold text-peacock underline-offset-4 hover:underline">
            How we work
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>

        {stats.length > 0 && (
          <dl className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-[1.5rem] border border-line bg-line lg:grid-cols-4">
            {stats.slice(0, 4).map((s) => (
              <div key={s.id} className="bg-white p-6 sm:p-8">
                <dd className="font-display text-4xl font-semibold tracking-[-0.03em] text-peacock sm:text-5xl">
                  <CountUp value={s.value} />
                </dd>
                <dt className="mt-2 text-sm text-muted">{s.label}</dt>
              </div>
            ))}
          </dl>
        )}

        {points.length > 0 && (
          <ul className="mt-12 grid gap-x-10 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
            {points.slice(0, 6).map((p, i) => (
              <Reveal as="li" key={p.id} delay={(i % 3) * 80} className="border-t border-line py-6">
                <span className="grid size-11 place-items-center rounded-full bg-mist text-peacock">
                  <Icon name={p.icon} className="size-5" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{p.title}</h3>
                <p className="mt-1.5 leading-relaxed text-ink-soft">{p.description}</p>
              </Reveal>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
