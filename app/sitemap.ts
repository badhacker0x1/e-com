import type { MetadataRoute } from "next";
import { getCategorySummaries, listProductSlugs } from "@/lib/catalog";
import { absoluteUrl } from "@/lib/site";

/**
 * Only pages worth indexing: the home page, the catalogue and every active
 * product. Cart, checkout, order tracking and the whole admin area are
 * excluded here and in robots.ts.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [slugs, categories] = await Promise.all([
    listProductSlugs(),
    getCategorySummaries(),
  ]);

  const now = new Date();

  return [
    {
      url: absoluteUrl("/"),
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: absoluteUrl("/shop"),
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    ...categories.map((category) => ({
      url: absoluteUrl(`/shop/${category.slug}`),
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    ...slugs.map((slug) => ({
      url: absoluteUrl(`/product/${slug}`),
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
  ];
}
