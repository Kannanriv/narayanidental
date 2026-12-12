import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/settings";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/portal", "/api", "/print", "/pay", "/auth"] },
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
