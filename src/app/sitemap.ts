import type { MetadataRoute } from "next";
import { getAllStrategySlugs } from "@/lib/strategies/definitions";
import { features } from "@/lib/features";
import { lessons } from "@/lib/learn/library";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://optionerd.com";

  const strategyPages = getAllStrategySlugs().map((slug) => ({
    url: `${baseUrl}/calculator/${slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/strategies`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    // Only listed while the surface is actually live — a sitemap pointing at
    // a 404 is worse than an omission.
    ...(features.pricing
      ? [
          {
            url: `${baseUrl}/pricing`,
            lastModified: new Date(),
            changeFrequency: "monthly" as const,
            priority: 0.6,
          },
        ]
      : []),
    ...strategyPages,
    { url: `${baseUrl}/learn`, priority: 0.8 },
    ...lessons.map(({ slug }) => ({ url: `${baseUrl}/learn/${slug}`, priority: 0.7 })),
  ];
}
