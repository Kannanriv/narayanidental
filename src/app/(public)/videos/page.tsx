import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard } from "lucide-react";
import type { VideoCategory } from "@prisma/client";
import { buttonClass } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { CtaBand, FilterChips } from "@/components/site/blocks";
import { PageIntro } from "@/components/site/section";
import { VIDEO_CATEGORIES, VideoCard } from "@/components/site/video-card";
import { getSiteSettings, getVideoCounts, getVideos } from "@/server/site/queries";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Videos: treatments explained",
  description: "Watch how root canals, implants, crowns and aligners work, learn brushing and flossing, and hear from patients of Narayani Dental Clinic.",
  alternates: { canonical: "/videos" },
};

export default async function VideosPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const active = VIDEO_CATEGORIES.find((c) => c.slug === category) ?? null;
  const [videos, counts, settings] = await Promise.all([getVideos((active?.key as VideoCategory) ?? null), getVideoCounts(), getSiteSettings()]);
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const playable = videos.filter((v) => v.youtubeId || v.fileUrl);

  return (
    <>
      <PageIntro
        title="Watch before you sit in the chair"
        lead="Knowing what will happen makes treatment easier. These short videos explain our most common procedures, everyday care and what patients thought afterwards."
      >
        <FilterChips
          label="Video categories"
          items={[
            { href: "/videos", label: "All videos", active: !active, count: total },
            ...VIDEO_CATEGORIES.map((c) => ({ href: `/videos?category=${c.slug}`, label: c.label, active: active?.slug === c.slug, count: counts[c.key] ?? 0 })),
          ]}
        />
      </PageIntro>

      <div className="container-page py-12 sm:py-16">
        <h2 className="sr-only">{active ? active.label : "All videos"}</h2>
        {playable.length === 0 ? (
          <EmptyState
            icon={<Clapperboard className="size-8" aria-hidden />}
            title={active ? `${active.label} are coming soon` : "Videos are coming soon"}
            action={
              <Link href={active ? "/videos" : "/services"} className={buttonClass("secondary")}>
                {active ? "See all videos" : "Read about treatments"}
              </Link>
            }
          >
            {active?.empty ?? "We're putting together short videos on each treatment."}
          </EmptyState>
        ) : (
          <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {playable.map((v, i) => (
              <li key={v.id} className={i === 0 && playable.length > 2 ? "sm:col-span-2 lg:col-span-2 lg:row-span-2" : undefined}>
                <VideoCard video={v} sizes={i === 0 ? "(min-width: 1024px) 50rem, 100vw" : "(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw"} />
              </li>
            ))}
          </ul>
        )}
      </div>
      <CtaBand settings={settings} title="Have a question a video didn't answer?" lead="Book a consultation and ask your dentist in person, or message us on WhatsApp." />
    </>
  );
}
