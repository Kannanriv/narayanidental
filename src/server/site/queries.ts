import "server-only";
import { cache } from "react";
import type { Prisma, VideoCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { istDateStr, weekdayOf } from "@/lib/time";
import { getSettings, fullAddress, type ClinicSettingsData } from "@/server/settings";
import { hoursForWeekday, intlDigits } from "./hours";
import { ratingSummary } from "./ratings";

/**
 * Read-only loaders for the public website. Each is wrapped in React `cache` (one query per request)
 * and degrades to an empty result when a table is empty or the DB is briefly unavailable, so marketing
 * pages always render.
 */

async function safe<T>(label: string, fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[site] ${label} failed:`, e instanceof Error ? e.message : e);
    return fallback;
  }
}

// ───────────────────────────── Settings ─────────────────────────────

const FALLBACK_SETTINGS: ClinicSettingsData = {
  id: "clinic",
  name: "Narayani Dental Clinic",
  tagline: "Root Canal & Implant Foundation",
  phone: "+91 98765 43210",
  altPhone: null,
  whatsapp: "+91 98765 43210",
  email: "care@narayanidental.in",
  addressLine: "Narayani Dental Clinic",
  landmark: "Opposite Sabhari Eye Hospital",
  city: "Hosur",
  state: "Tamil Nadu",
  pincode: "635109",
  mapEmbedUrl: null,
  mapLink: null,
  latitude: null,
  longitude: null,
  hours: [
    { day: "Mon – Sat", time: "9:30 AM – 1:30 PM" },
    { day: "Mon – Sat", time: "4:30 PM – 8:30 PM" },
    { day: "Sun", time: "10:00 AM – 1:00 PM" },
  ],
  heroTitle: "Save the tooth if we can. Replace it for life if we can't.",
  heroSubtitle:
    "Root canals and dental implants are what we do every day in Hosur, alongside gentle family dentistry, braces and aligners.",
  heroImageUrl: null,
  aboutTitle: "A root canal and implant practice in the heart of Hosur",
  aboutText:
    "Narayani Dental Clinic was set up to give Hosur specialist-level root canal and implant care close to home, with honest estimates and unhurried appointments.",
  aboutImageUrl: null,
  googleReviewUrl: null,
  facebookUrl: null,
  instagramUrl: null,
  instagramReels: [],
  youtubeUrl: null,
  gstin: null,
  bookingAdvance: 0,
  invoicePrefix: "INV",
  updatedAt: new Date(0),
};

export const getSiteSettings = cache(() => safe("settings", () => getSettings(), FALLBACK_SETTINGS));

export type SiteSettings = ClinicSettingsData;

/** Derived contact links used across header, footer and CTAs. */
export function contactLinks(s: SiteSettings) {
  const address = fullAddress(s);
  const query = encodeURIComponent(`${s.name}, ${address}`);
  return {
    address,
    tel: `tel:+${intlDigits(s.phone)}`,
    whatsapp: `https://wa.me/${intlDigits(s.whatsapp || s.phone)}?text=${encodeURIComponent(`Hello ${s.name}, I'd like to book a visit.`)}`,
    mapLink: s.mapLink || `https://www.google.com/maps/search/?api=1&query=${query}`,
    mapEmbed: s.mapEmbedUrl || `https://www.google.com/maps?q=${query}&output=embed`,
    email: `mailto:${s.email}`,
  };
}

/** Today's opening hours in IST, e.g. "9:30 AM – 1:30 PM, 4:30 PM – 8:30 PM", or null when closed/unknown. */
export function todaysHours(s: SiteSettings, now = new Date()) {
  return hoursForWeekday(s.hours, weekdayOf(istDateStr(now)));
}

// ───────────────────────────── Services ─────────────────────────────

const websiteService = { active: true, showOnWebsite: true } satisfies Prisma.ServiceWhereInput;

export const getWebsiteServices = cache(() =>
  safe(
    "services",
    () =>
      db.service.findMany({
        where: websiteService,
        include: { category: true },
        orderBy: [{ order: "asc" }, { name: "asc" }],
      }),
    [],
  ),
);

export type WebsiteService = Awaited<ReturnType<typeof getWebsiteServices>>[number];

/** Website services grouped by category (in category order); uncategorised services go last under "More care". */
export const getServicesByCategory = cache(async () => {
  const services = await getWebsiteServices();
  const groups = new Map<string, { id: string; name: string; slug: string; order: number; services: WebsiteService[] }>();
  for (const s of services) {
    const key = s.category?.id ?? "_other";
    if (!groups.has(key))
      groups.set(key, s.category ? { ...s.category, services: [] } : { id: "_other", name: "More care", slug: "more", order: 9999, services: [] });
    groups.get(key)!.services.push(s);
  }
  return [...groups.values()].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
});

export const getServiceBySlug = cache((slug: string) =>
  safe(
    "service",
    () =>
      db.service.findFirst({
        where: { slug, ...websiteService },
        include: {
          category: true,
          reviews: { where: { status: "APPROVED" }, orderBy: [{ featured: "desc" }, { createdAt: "desc" }], take: 6 },
          videos: { where: { published: true }, orderBy: [{ featured: "desc" }, { order: "asc" }], take: 4 },
          faqs: { where: { published: true }, orderBy: { order: "asc" } },
        },
      }),
    null,
  ),
);

/** Find a service whose slug or name matches any of the hints (used for the home "what brings you in" chooser). */
export function pickService<T extends { slug: string; name: string }>(services: T[], hints: string[]): T | null {
  const lower = hints.map((h) => h.toLowerCase());
  return (
    services.find((s) => lower.some((h) => s.slug.includes(h))) ?? services.find((s) => lower.some((h) => s.name.toLowerCase().includes(h))) ?? null
  );
}

// ───────────────────────────── People & proof ─────────────────────────────

export const getDoctors = cache(() =>
  safe(
    "doctors",
    () =>
      db.doctor.findMany({
        where: { showOnWebsite: true, user: { active: true } },
        include: { user: { select: { name: true } } },
        orderBy: [{ order: "asc" }, { experienceYears: "desc" }],
      }),
    [],
  ),
);

export type WebsiteDoctor = Awaited<ReturnType<typeof getDoctors>>[number];
export const doctorName = (d: { title: string; user: { name: string } }) =>
  d.user.name.match(/^dr\.?\s/i) ? d.user.name : `${d.title} ${d.user.name}`.trim();

export const getWhyUsPoints = cache(() => safe("why-us", () => db.whyUsPoint.findMany({ orderBy: { order: "asc" } }), []));
export const getStats = cache(() => safe("stats", () => db.stat.findMany({ orderBy: { order: "asc" } }), []));

const reviewInclude = { service: { select: { name: true, slug: true } } } satisfies Prisma.ReviewInclude;

export const getReviews = cache((opts: { serviceId?: string | null; featured?: boolean; take?: number } = {}) =>
  safe(
    "reviews",
    () =>
      db.review.findMany({
        where: {
          status: "APPROVED",
          ...(opts.serviceId ? { serviceId: opts.serviceId } : {}),
          ...(opts.featured ? { featured: true } : {}),
        },
        include: reviewInclude,
        orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        take: opts.take ?? 60,
      }),
    [],
  ),
);

export type WebsiteReview = Awaited<ReturnType<typeof getReviews>>[number];

/** Paginated approved reviews for /reviews. */
export const getReviewPage = cache((serviceId: string | null, page: number, perPage = 18) =>
  safe(
    "review-page",
    async () => {
      const where: Prisma.ReviewWhereInput = { status: "APPROVED", ...(serviceId ? { serviceId } : {}) };
      const [items, total] = await Promise.all([
        db.review.findMany({ where, include: reviewInclude, orderBy: [{ featured: "desc" }, { createdAt: "desc" }], skip: (page - 1) * perPage, take: perPage }),
        db.review.count({ where }),
      ]);
      return { items, total, pages: Math.max(1, Math.ceil(total / perPage)) };
    },
    { items: [] as WebsiteReview[], total: 0, pages: 1 },
  ),
);

/** Featured reviews for scrollers; tops up with recent 4–5★ reviews when fewer than `take` are featured. */
export const getFeaturedReviews = cache(async (take = 8) => {
  const featured = await getReviews({ featured: true, take });
  if (featured.length >= take) return featured;
  const more = await safe(
    "reviews-top-up",
    () =>
      db.review.findMany({
        where: { status: "APPROVED", featured: false, rating: { gte: 4 } },
        include: reviewInclude,
        orderBy: { createdAt: "desc" },
        take: take - featured.length,
      }),
    [],
  );
  return [...featured, ...more];
});

export const getReviewSummary = cache((serviceId?: string | null) =>
  safe(
    "review-summary",
    async () => {
      const rows = await db.review.groupBy({
        by: ["rating"],
        where: { status: "APPROVED", ...(serviceId ? { serviceId } : {}) },
        _count: { _all: true },
      });
      return ratingSummary(rows.map((r) => ({ rating: r.rating, count: r._count._all })));
    },
    ratingSummary([]),
  ),
);

/** Services that have at least one approved review (for the reviews filter). */
export const getReviewedServices = cache(() =>
  safe(
    "reviewed-services",
    () =>
      db.service.findMany({
        where: { reviews: { some: { status: "APPROVED" } } },
        select: { id: true, name: true, slug: true, _count: { select: { reviews: { where: { status: "APPROVED" } } } } },
        orderBy: { order: "asc" },
      }),
    [],
  ),
);

// ───────────────────────────── Media ─────────────────────────────

export const getVideos = cache((category?: VideoCategory | null) =>
  safe(
    "videos",
    () =>
      db.video.findMany({
        where: { published: true, ...(category ? { category } : {}) },
        include: { service: { select: { name: true, slug: true } } },
        orderBy: [{ featured: "desc" }, { order: "asc" }, { createdAt: "desc" }],
      }),
    [],
  ),
);

export type WebsiteVideo = Awaited<ReturnType<typeof getVideos>>[number];

export const getVideoCounts = cache(() =>
  safe(
    "video-counts",
    async () => {
      const rows = await db.video.groupBy({ by: ["category"], where: { published: true }, _count: { _all: true } });
      return Object.fromEntries(rows.map((r) => [r.category, r._count._all])) as Partial<Record<VideoCategory, number>>;
    },
    {} as Partial<Record<VideoCategory, number>>,
  ),
);

export const getGallery = cache((category?: string | null) =>
  safe(
    "gallery",
    () =>
      db.galleryImage.findMany({
        where: { published: true, ...(category ? { category } : {}) },
        orderBy: [{ order: "asc" }, { createdAt: "desc" }],
      }),
    [],
  ),
);

export const getGalleryCategories = cache(() =>
  safe(
    "gallery-categories",
    async () => {
      const rows = await db.galleryImage.groupBy({ by: ["category"], where: { published: true }, _count: { _all: true } });
      return rows.map((r) => ({ name: r.category, count: r._count._all })).sort((a, b) => a.name.localeCompare(b.name));
    },
    [] as { name: string; count: number }[],
  ),
);

// ───────────────────────────── Blog & FAQ ─────────────────────────────

const publishedPost = { published: true } satisfies Prisma.BlogPostWhereInput;

export const getBlogPosts = cache((page = 1, perPage = 12) =>
  safe(
    "blog",
    async () => {
      const [items, total] = await Promise.all([
        db.blogPost.findMany({
          where: publishedPost,
          orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
          skip: (page - 1) * perPage,
          take: perPage,
        }),
        db.blogPost.count({ where: publishedPost }),
      ]);
      return { items, total, pages: Math.max(1, Math.ceil(total / perPage)) };
    },
    { items: [], total: 0, pages: 1 },
  ),
);

export const getBlogPost = cache((slug: string) =>
  safe("blog-post", () => db.blogPost.findFirst({ where: { slug, ...publishedPost } }), null),
);

export const getRelatedPosts = cache((id: string, tags: string[]) =>
  safe(
    "blog-related",
    async () => {
      const tagged = tags.length
        ? await db.blogPost.findMany({ where: { ...publishedPost, id: { not: id }, tags: { hasSome: tags } }, orderBy: { publishedAt: "desc" }, take: 3 })
        : [];
      if (tagged.length >= 3) return tagged;
      const recent = await db.blogPost.findMany({
        where: { ...publishedPost, id: { notIn: [id, ...tagged.map((p) => p.id)] } },
        orderBy: { publishedAt: "desc" },
        take: 3 - tagged.length,
      });
      return [...tagged, ...recent];
    },
    [],
  ),
);

export const getFaqs = cache(() =>
  safe(
    "faqs",
    () =>
      db.faq.findMany({
        where: { published: true },
        include: { service: { select: { name: true, slug: true, order: true } } },
        orderBy: { order: "asc" },
      }),
    [],
  ),
);

export type WebsiteFaq = Awaited<ReturnType<typeof getFaqs>>[number];

/** FAQs grouped by their service ("General questions" first). */
export function groupFaqs(faqs: WebsiteFaq[]) {
  const groups = new Map<string, { title: string; order: number; items: WebsiteFaq[] }>();
  for (const f of faqs) {
    const key = f.service?.slug ?? "_general";
    if (!groups.has(key)) groups.set(key, { title: f.service ? f.service.name : "General questions", order: f.service ? f.service.order + 1 : -1, items: [] });
    groups.get(key)!.items.push(f);
  }
  return [...groups.entries()].map(([id, g]) => ({ id, ...g })).sort((a, b) => a.order - b.order);
}

/** For the sitemap. */
export const getSitemapEntries = cache(() =>
  safe(
    "sitemap",
    async () => {
      const [services, posts] = await Promise.all([
        db.service.findMany({ where: websiteService, select: { slug: true, updatedAt: true } }),
        db.blogPost.findMany({ where: publishedPost, select: { slug: true, updatedAt: true } }),
      ]);
      return { services, posts };
    },
    { services: [], posts: [] } as { services: { slug: string; updatedAt: Date }[]; posts: { slug: string; updatedAt: Date }[] },
  ),
);
