import type { MetadataRoute } from "next";
import { absoluteUrl, isPubliclyIndexable } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  // Until a real origin is configured, refuse everything: a preview or staging
  // copy of a shop getting indexed competes with the real one.
  if (!isPubliclyIndexable()) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/checkout",
          "/orders",
          "/cart",
        ],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
