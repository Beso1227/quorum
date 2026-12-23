import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/utils";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: new Date("2026-12-23"),
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/faq/`,
      lastModified: new Date("2026-12-23"),
      changeFrequency: "monthly",
      priority: 0.6,
    },
  ];
}
