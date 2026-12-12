import Link from "next/link";
import type { WebsiteVideo } from "@/server/site/queries";
import { LiteYouTube } from "./lite-youtube";

export const VIDEO_CATEGORIES = [
  { key: "TESTIMONIAL", slug: "patient-stories", label: "Patient stories", empty: "Patient stories are coming soon. We're recording them with patients who have finished treatment." },
  { key: "EDUCATION", slug: "treatment-explained", label: "Treatment explained", empty: "Treatment explainers are coming soon." },
  { key: "PROCEDURE", slug: "procedures", label: "Procedures", empty: "Procedure walk-throughs are coming soon." },
  { key: "CLINIC_TOUR", slug: "clinic-tour", label: "Clinic tour", empty: "A video tour of the clinic is coming soon. Until then, see the photos in our gallery." },
] as const;

/** A video tile: lite YouTube embed or an uploaded file with native controls. */
export function VideoPlayer({ video, sizes }: { video: WebsiteVideo; sizes?: string }) {
  if (video.youtubeId) return <LiteYouTube id={video.youtubeId} title={video.title} thumbnail={video.thumbnailUrl} durationLabel={video.durationLabel} sizes={sizes} />;
  if (video.fileUrl)
    return (
      <video
        controls
        preload="metadata"
        poster={video.thumbnailUrl ?? undefined}
        className="aspect-video w-full rounded-[var(--radius-card)] bg-ink object-cover"
        aria-label={video.title}
      >
        <source src={video.fileUrl} />
      </video>
    );
  return null;
}

export function VideoCard({ video, sizes }: { video: WebsiteVideo; sizes?: string }) {
  return (
    <article>
      <VideoPlayer video={video} sizes={sizes} />
      <h3 className="mt-3 text-lg font-semibold leading-snug">{video.title}</h3>
      {video.description && <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-muted">{video.description}</p>}
      {video.service && (
        <Link href={`/services/${video.service.slug}`} className="mt-2 inline-block text-sm font-semibold text-peacock underline-offset-4 hover:underline">
          About {video.service.name.toLowerCase()}
        </Link>
      )}
    </article>
  );
}
