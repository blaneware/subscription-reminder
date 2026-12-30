import type { MetadataRoute } from "next";
import { SERVICES } from "../lib/services";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://blaneware.github.io/subscription-reminder";
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/cancel/`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/privacy/`, changeFrequency: "yearly", priority: 0.3 },
    ...SERVICES.map((service) => ({
      url: `${base}/cancel/${service.id}/`,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
