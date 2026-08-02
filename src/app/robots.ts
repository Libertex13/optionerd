import type { MetadataRoute } from "next";
import { features } from "@/lib/features";

export default function robots(): MetadataRoute.Robots {
  // Account-only surfaces have nothing to offer a crawler. The rest are
  // flagged-off routes that 404 until their feature comes back on — so they
  // drop out of this list automatically when it does.
  const disallow = [
    "/api/",
    "/account",
    "/auth/",
    "/trades",
    ...(features.portfolio ? [] : ["/portfolio"]),
    ...(features.pricing ? [] : ["/pricing"]),
  ];

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow,
    },
    sitemap: "https://optionerd.com/sitemap.xml",
  };
}
