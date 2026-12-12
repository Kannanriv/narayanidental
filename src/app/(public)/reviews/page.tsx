import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquareQuote } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { CtaBand, FilterChips } from "@/components/site/blocks";
import { Pager, pageParam } from "@/components/site/pager";
import { RatingBreakdown, ReviewCard, ReviewCta } from "@/components/site/reviews";
import { getReviewPage, getReviewSummary, getReviewedServices, getSiteSettings } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Patient reviews",
  description: "Read reviews from patients of Narayani Dental Clinic, Hosur, for root canals, implants, braces and more. Filter by treatment.",
  alternates: { canonical: "/reviews" },
};

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ service?: string; page?: string }> }) {
  const sp = await searchParams;
  const [services, settings] = await Promise.all([getReviewedServices(), getSiteSettings()]);
  const service = services.find((s) => s.slug === sp.service) ?? null;
  const page = pageParam(sp.page);
  const [summary, list] = await Promise.all([getReviewSummary(service?.id ?? null), getReviewPage(service?.id ?? null, page)]);
  const qs = (p: number) => {
    const q = new URLSearchParams();
    if (service) q.set("service", service.slug);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `/reviews?${s}` : "/reviews";
  };

  return (
    <>
      <header className="border-b border-line bg-mist-2">
        <div className="container-page grid gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-end lg:gap-16">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.05] sm:text-5xl">What patients say about us</h1>
            <p className="mt-4 max-w-xl text-lg leading-relaxed text-ink-soft">
              Reviews come from our patient portal, where only people who have visited can write one, and from Google and other review sites. Each one shows where it came from.
            </p>
            <div className="mt-6">
              <ReviewCta googleReviewUrl={settings.googleReviewUrl} />
            </div>
          </div>
          <div className="rounded-[1.25rem] border border-line bg-white p-6 sm:p-8">
            {service && <p className="mb-4 text-sm font-semibold text-peacock">{service.name}</p>}
            <RatingBreakdown summary={summary} />
          </div>
        </div>
      </header>

      <div className="container-page py-10 sm:py-14">
        {services.length > 1 && (
          <FilterChips
            label="Filter reviews by treatment"
            items={[
              { href: "/reviews", label: "All treatments", active: !service },
              ...services.map((s) => ({ href: `/reviews?service=${s.slug}`, label: s.name, active: service?.id === s.id, count: s._count.reviews })),
            ]}
          />
        )}

        {list.items.length === 0 ? (
          <div className="mt-10">
            <EmptyState
              icon={<MessageSquareQuote className="size-8" aria-hidden />}
              title={service ? `No reviews for ${service.name.toLowerCase()} yet` : "No reviews yet"}
              action={
                <Link href="/portal/review" className={buttonClass("primary")}>
                  Write the first review
                </Link>
              }
            >
              Visited us recently? Sign in to the patient portal and tell others how it went.
            </EmptyState>
          </div>
        ) : (
          <>
            <h2 className="sr-only">Reviews</h2>
            <ul className="mt-8 columns-1 gap-4 md:columns-2 xl:columns-3">
              {list.items.map((r) => (
                <li key={r.id} className="mb-4 break-inside-avoid">
                  <ReviewCard review={r} clamp={false} />
                </li>
              ))}
            </ul>
            <Pager page={page} pages={list.pages} href={qs} />
          </>
        )}
      </div>
      <CtaBand settings={settings} title="Join them. Book your first visit." />
    </>
  );
}
