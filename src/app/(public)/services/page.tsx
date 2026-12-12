import type { Metadata } from "next";
import Link from "next/link";
import { Clock3 } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { CtaBand, FilterChips } from "@/components/site/blocks";
import { serviceFallbackImage } from "@/components/site/images";
import { PageIntro } from "@/components/site/section";
import { durationLabel, priceFromLabel } from "@/components/site/service-bits";
import { ArchImage } from "@/components/site/site-image";
import { getServicesByCategory, getSiteSettings } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Treatments and prices",
  description: "Root canal treatment, dental implants, braces and aligners, crowns, cleaning, whitening and children's dentistry in Hosur, with starting prices.",
  alternates: { canonical: "/services" },
};

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const [{ category }, groups, settings] = await Promise.all([searchParams, getServicesByCategory(), getSiteSettings()]);
  const active = groups.find((g) => g.slug === category) ? category : undefined;
  const shown = active ? groups.filter((g) => g.slug === active) : groups;
  const total = groups.reduce((n, g) => n + g.services.length, 0);

  return (
    <>
      <PageIntro
        title="Treatments"
        lead="Every treatment starts with an examination and a written estimate. Prices below are starting points; your dentist confirms the exact cost before any work begins."
      >
        {groups.length > 1 && (
          <FilterChips
            label="Filter treatments by category"
            items={[
              { href: "/services", label: "All", active: !active, count: total },
              ...groups.map((g) => ({ href: `/services?category=${g.slug}`, label: g.name, active: active === g.slug, count: g.services.length })),
            ]}
          />
        )}
      </PageIntro>

      <div className="container-page py-12 sm:py-16">
        {shown.length === 0 ? (
          <EmptyState
            title="Our treatment list is being updated"
            action={
              <Link href="/contact" className={buttonClass("primary")}>
                Ask us a question
              </Link>
            }
          >
            Call or message us and we&rsquo;ll tell you what we offer and what it costs.
          </EmptyState>
        ) : (
          <div className="space-y-16">
            {shown.map((g) => (
              <section key={g.id} aria-labelledby={`cat-${g.slug}`}>
                <h2 id={`cat-${g.slug}`} className="text-2xl font-semibold sm:text-3xl">
                  {g.name}
                </h2>
                <ul className="mt-6 divide-y divide-line border-y border-line">
                  {g.services.map((s) => {
                    const price = priceFromLabel(s.priceFrom);
                    return (
                      <li key={s.id} className="grid grid-cols-[4.5rem_1fr] gap-4 py-6 sm:grid-cols-[5.5rem_1fr_auto] sm:items-center sm:gap-6">
                        <ArchImage
                          src={s.imageUrl || serviceFallbackImage(s)}
                          alt=""
                          sizes="88px"
                          className="aspect-[4/5] w-full"
                        />
                        <div className="min-w-0">
                          <h3 className="text-xl font-semibold">
                            <Link href={`/services/${s.slug}`} className="hover:text-peacock">
                              {s.name}
                            </Link>
                          </h3>
                          {s.tagline && <p className="mt-1 leading-relaxed text-ink-soft">{s.tagline}</p>}
                          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
                            {price && <span className="font-semibold text-ink tabular">{price}</span>}
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="size-3.5" aria-hidden />
                              {durationLabel(s.durationMins)} per sitting
                            </span>
                          </p>
                        </div>
                        <div className="col-span-2 flex gap-2 sm:col-span-1">
                          <Link href={`/services/${s.slug}`} className={buttonClass("secondary", "sm")}>
                            Details<span className="sr-only"> about {s.name}</span>
                          </Link>
                          {s.bookable && (
                            <Link href={`/book?service=${s.id}`} className={buttonClass("primary", "sm")}>
                              Book<span className="sr-only"> {s.name}</span>
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
      <CtaBand settings={settings} title="Not sure which treatment you need?" lead="Book a consultation. We examine, explain your options and put the estimate in writing." />
    </>
  );
}
