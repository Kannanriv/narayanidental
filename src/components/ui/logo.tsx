import Image from "next/image";
import { cn } from "@/lib/utils";

// Emblem cut from the clinic's logo (NARAYANI arc, implant-tooth, open hand), transparent PNG.
// Built from docs/brand/logo-source.jpg; the full logo with the tagline is /brand/logo-full.png.
const SRC = "/brand/logo-mark.png";
const RATIO = 1175 / 1154; // width / height of the source PNG

/**
 * The clinic's logo mark. `size` is the rendered height in px.
 * The mark is navy on transparent: on dark surfaces pass `tile` to sit it on a white tile.
 * Decorative by default (the clinic name is always next to it); pass `alt` when it stands alone.
 */
export function LogoMark({
  size = 40,
  tile = false,
  alt = "",
  priority = false,
  className,
}: {
  size?: number;
  tile?: boolean;
  alt?: string;
  priority?: boolean;
  className?: string;
}) {
  const img = (
    <Image
      src={SRC}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      width={Math.round(size * RATIO)}
      height={size}
      priority={priority}
      className={cn("shrink-0 select-none", !tile && className)}
      draggable={false}
    />
  );
  if (!tile) return img;
  return <span className={cn("inline-grid shrink-0 place-items-center rounded-xl bg-white p-1 shadow-sm", className)}>{img}</span>;
}
