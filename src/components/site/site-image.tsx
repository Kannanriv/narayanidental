import Image, { type ImageProps } from "next/image";
import { cn } from "@/lib/utils";
import { isOptimizable } from "./images";

/** next/image that falls back to unoptimised delivery for CMS uploads and unknown hosts. */
export function SiteImage({ src, alt, ...props }: Omit<ImageProps, "src"> & { src: string }) {
  return <Image src={src} alt={alt} unoptimized={!isOptimizable(src)} {...props} />;
}

/**
 * The signature arch: imagery masked like a tooth crown / temple arch.
 * The parent sets the size; pass `className` for aspect ratio, e.g. "aspect-[4/5]".
 */
export function ArchImage({
  src,
  alt,
  sizes,
  priority,
  className,
  imgClassName,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  imgClassName?: string;
}) {
  return (
    <div className={cn("arch relative isolate bg-mist", className)}>
      <SiteImage src={src} alt={alt} fill sizes={sizes} priority={priority} className={cn("object-cover", imgClassName)} />
    </div>
  );
}
