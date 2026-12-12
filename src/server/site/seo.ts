import { siteUrl } from "@/server/settings";
import { openingHoursSpec } from "./hours";
import type { SiteSettings, WebsiteReview } from "./queries";
import type { RatingSummary } from "./ratings";

/** schema.org Dentist (LocalBusiness) with rating and a few reviews, for the home page. */
export function dentistJsonLd(settings: SiteSettings, summary: RatingSummary, reviews: WebsiteReview[]) {
  const url = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "Dentist",
    "@id": `${url}/#clinic`,
    name: settings.name,
    description: settings.tagline,
    url,
    telephone: settings.phone,
    email: settings.email,
    image: settings.heroImageUrl || undefined,
    priceRange: "₹₹",
    address: {
      "@type": "PostalAddress",
      streetAddress: `${settings.addressLine}, ${settings.landmark}`,
      addressLocality: settings.city,
      addressRegion: settings.state,
      postalCode: settings.pincode,
      addressCountry: "IN",
    },
    ...(settings.latitude && settings.longitude ? { geo: { "@type": "GeoCoordinates", latitude: settings.latitude, longitude: settings.longitude } } : {}),
    ...(settings.mapLink ? { hasMap: settings.mapLink } : {}),
    openingHoursSpecification: openingHoursSpec(settings.hours),
    sameAs: [settings.facebookUrl, settings.instagramUrl, settings.youtubeUrl].filter(Boolean),
    ...(summary.count
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: summary.average, reviewCount: summary.count, bestRating: 5, worstRating: 1 } }
      : {}),
    review: reviews.slice(0, 5).map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: r.authorName },
      datePublished: r.createdAt.toISOString().slice(0, 10),
      reviewBody: r.text,
      reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
    })),
  };
}
