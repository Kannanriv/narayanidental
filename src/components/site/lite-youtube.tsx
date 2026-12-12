"use client";

import Image from "next/image";
import { useState } from "react";
import { Play } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Privacy-friendly YouTube embed: shows the thumbnail and loads the youtube-nocookie iframe only
 * after the visitor presses play (no third-party requests on page load).
 */
export function LiteYouTube({
  id,
  title,
  thumbnail,
  durationLabel,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  className,
}: {
  id: string;
  title: string;
  thumbnail?: string | null;
  durationLabel?: string | null;
  sizes?: string;
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const thumb = thumbnail || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  const optimizable = thumb.startsWith("https://i.ytimg.com/") || thumb.startsWith("https://images.unsplash.com/");

  return (
    <div className={cn("relative aspect-video overflow-hidden rounded-[var(--radius-card)] bg-ink", className)}>
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 size-full text-left">
          <Image src={thumb} alt="" fill sizes={sizes} unoptimized={!optimizable} className="object-cover opacity-90 transition-opacity group-hover:opacity-100" />
          <span className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/10 to-transparent" aria-hidden />
          <span className="absolute left-1/2 top-1/2 inline-flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-peacock shadow-lift transition-transform group-hover:scale-105">
            <Play className="ml-1 size-7 fill-current" aria-hidden />
          </span>
          {durationLabel && (
            <span className="absolute bottom-3 right-3 rounded-md bg-ink/80 px-2 py-0.5 text-xs font-semibold text-white tabular">{durationLabel}</span>
          )}
          <span className="sr-only">Play video: {title}</span>
        </button>
      )}
    </div>
  );
}
