import type { Metadata } from "next";
import { Images } from "lucide-react";
import { EmptyState } from "@/components/ui/misc";
import { BeforeAfter } from "@/components/site/before-after";
import { CtaBand, FilterChips } from "@/components/site/blocks";
import { PageIntro } from "@/components/site/section";
import { SiteImage } from "@/components/site/site-image";
import { slugify } from "@/lib/utils";
import { getGallery, getGalleryCategories, getSiteSettings } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Smile gallery",
  description: "Before and after photos of treatments at Narayani Dental Clinic, Hosur, plus a look inside the clinic.",
  alternates: { canonical: "/gallery" },
};

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const [categories, settings] = await Promise.all([getGalleryCategories(), getSiteSettings()]);
  const active = categories.find((c) => slugify(c.name) === category) ?? null;
  const images = await getGallery(active?.name ?? null);
  const pairs = images.filter((i) => i.afterUrl);
  const singles = images.filter((i) => !i.afterUrl);
  const total = categories.reduce((n, c) => n + c.count, 0);

  return (
    <>
      <PageIntro
        title="Smile gallery"
        lead="Results from patients treated at Narayani, shared with their permission, and a look around the clinic before your first visit. Drag the handle on a photo to compare before and after."
      >
        {categories.length > 1 && (
          <FilterChips
            label="Gallery categories"
            items={[
              { href: "/gallery", label: "Everything", active: !active, count: total },
              ...categories.map((c) => ({ href: `/gallery?category=${slugify(c.name)}`, label: c.name, active: active?.name === c.name, count: c.count })),
            ]}
          />
        )}
      </PageIntro>

      <div className="container-page space-y-16 py-12 sm:py-16">
        {images.length === 0 && (
          <EmptyState icon={<Images className="size-8" aria-hidden />} title="Photos are on their way">
            We&rsquo;re adding before and after photos as patients finish treatment and give their consent.
          </EmptyState>
        )}

        {pairs.length > 0 && (
          <section aria-labelledby="ba-heading">
            <h2 id="ba-heading" className="text-2xl font-semibold sm:text-3xl">
              Before and after
            </h2>
            <ul className="mt-6 grid gap-x-8 gap-y-10 md:grid-cols-2">
              {pairs.map((p) => (
                <li key={p.id}>
                  <BeforeAfter before={p.imageUrl} after={p.afterUrl!} title={p.title} sizes="(min-width: 768px) 50vw, 100vw" />
                  <p className="mt-3 font-semibold text-ink">{p.title}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {singles.length > 0 && (
          <section aria-labelledby="photos-heading">
            <h2 id="photos-heading" className="text-2xl font-semibold sm:text-3xl">
              {active && !pairs.length ? active.name : "Inside the clinic"}
            </h2>
            <ul className="mt-6 columns-1 gap-4 sm:columns-2 lg:columns-3">
              {singles.map((g, i) => (
                <li key={g.id} className="mb-4 break-inside-avoid">
                  <figure>
                    <div className={`relative overflow-hidden bg-mist ${i % 5 === 0 ? "arch aspect-[4/5]" : "aspect-[4/3] rounded-[var(--radius-card)]"}`}>
                      <SiteImage src={g.imageUrl} alt={g.title} fill sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                    </div>
                    <figcaption className="mt-2 text-sm text-muted">{g.title}</figcaption>
                  </figure>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <CtaBand settings={settings} title="Your smile could be next" lead="Book a consultation to talk through what's possible and what it costs." />
    </>
  );
}
