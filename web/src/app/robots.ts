import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Site Control is a working console with site data, not a page to index.
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/supervisor"] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
