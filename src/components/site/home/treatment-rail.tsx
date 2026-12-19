import { serviceFallbackImage } from "@/components/site/images";
import { durationLabel } from "@/components/site/service-bits";
import type { WebsiteService } from "@/server/site/queries";
import { TreatmentRailList, type RailItem } from "./treatment-rail-list";

/**
 * Treatments as large editorial rows on dark. The heading stays pinned while the rows scroll up beneath it,
 * and the row in the middle of the screen lights up (see treatment-rail-list.tsx).
 */
export function TreatmentRail({ services }: { services: WebsiteService[] }) {
  if (!services.length) return null;
  // Only what the rows show reaches the browser.
  const items: RailItem[] = services.map((s) => ({
    id: s.id,
    slug: s.slug,
    name: s.name,
    tagline: s.tagline ?? "",
    duration: `${durationLabel(s.durationMins)} per sitting`,
    image: s.imageUrl || serviceFallbackImage(s),
  }));
  return <TreatmentRailList items={items} />;
}
