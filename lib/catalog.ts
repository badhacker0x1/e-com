import { cacheLife, cacheTag } from "next/cache";
import type { Prisma } from "./generated/prisma/client";
import { prisma } from "./db";
import { CATEGORIES, type Category, type SortOption } from "./constants";
import { parseImages, parseSpecs, type SpecRow } from "./json";

/**
 * Read side of the catalogue.
 *
 * Cache Components is enabled, so these reads are explicitly cached and tagged.
 * Admin mutations call `revalidateTag(CATALOG_TAG)` to push changes live.
 * Note the constraint: a cached function may not read cookies, headers or
 * searchParams — callers read those and pass them in as arguments, which then
 * form part of the cache key.
 */
export const CATALOG_TAG = "catalog";

const FALLBACK_IMAGE = "/products/placeholder.svg";

export type ProductCardView = {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  category: string;
  subcategory: string | null;
  priceMinor: number;
  compareAtMinor: number | null;
  image: string;
  isSoldOut: boolean;
  variantCount: number;
};

export type ProductDetailView = ProductCardView & {
  description: string | null;
  images: string[];
  specs: SpecRow[];
  variants: VariantView[];
};

export type VariantView = {
  id: string;
  name: string;
  priceMinor: number;
  isSoldOut: boolean;
};

export type CategorySummary = {
  category: Category;
  slug: string;
  productCount: number;
  previewImage: string;
};

const CARD_SELECT = {
  id: true,
  slug: true,
  name: true,
  brand: true,
  category: true,
  subcategory: true,
  priceMinor: true,
  compareAtMinor: true,
  imagesJson: true,
  stock: true,
  _count: { select: { variants: true } },
} satisfies Prisma.ProductSelect;

/** Derived from CARD_SELECT so the row shape can never drift from the query. */
type CardRow = Prisma.ProductGetPayload<{ select: typeof CARD_SELECT }>;

function toCardView(row: CardRow): ProductCardView {
  const [firstImage] = parseImages(row.imagesJson);

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    category: row.category,
    subcategory: row.subcategory,
    priceMinor: row.priceMinor,
    compareAtMinor: row.compareAtMinor,
    image: firstImage ?? FALLBACK_IMAGE,
    isSoldOut: row.stock <= 0 && row._count.variants === 0,
    variantCount: row._count.variants,
  };
}

function orderByFor(sort: SortOption): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case "price-asc":
      return [{ priceMinor: "asc" }];
    case "price-desc":
      return [{ priceMinor: "desc" }];
    case "newest":
      return [{ createdAt: "desc" }];
    case "featured":
      return [{ isFeatured: "desc" }, { createdAt: "desc" }];
  }
}

export type ListProductsOptions = {
  category?: Category | null;
  sort?: SortOption;
  query?: string | null;
};

export async function listProducts({
  category = null,
  sort = "featured",
  query = null,
}: ListProductsOptions = {}): Promise<ProductCardView[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  const trimmedQuery = query?.trim();

  const rows = await prisma.product.findMany({
    where: {
      isActive: true,
      ...(category ? { category } : {}),
      ...(trimmedQuery
        ? {
            OR: [
              { name: { contains: trimmedQuery } },
              { brand: { contains: trimmedQuery } },
              { subcategory: { contains: trimmedQuery } },
            ],
          }
        : {}),
    },
    orderBy: orderByFor(sort),
    select: CARD_SELECT,
  });

  return rows.map(toCardView);
}

export async function getFeaturedProducts(
  limit = 6,
): Promise<ProductCardView[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  const rows = await prisma.product.findMany({
    where: { isActive: true, isFeatured: true },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: CARD_SELECT,
  });

  return rows.map(toCardView);
}

export async function getProductBySlug(
  slug: string,
): Promise<ProductDetailView | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  const row = await prisma.product.findFirst({
    where: { slug, isActive: true },
    select: {
      ...CARD_SELECT,
      description: true,
      specsJson: true,
      variants: {
        where: { isActive: true },
        orderBy: { name: "asc" },
        select: { id: true, name: true, priceMinor: true, stock: true },
      },
    },
  });

  if (!row) return null;

  return {
    ...toCardView(row),
    description: row.description,
    images: parseImages(row.imagesJson),
    specs: parseSpecs(row.specsJson),
    variants: row.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      priceMinor: variant.priceMinor ?? row.priceMinor,
      isSoldOut: variant.stock <= 0,
    })),
  };
}

/** Powers the home-page category grid, including an image for each tile. */
export async function getCategorySummaries(): Promise<CategorySummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  const rows = await prisma.product.findMany({
    where: { isActive: true },
    orderBy: { isFeatured: "desc" },
    select: { category: true, imagesJson: true },
  });

  return CATEGORIES.map((category) => {
    const inCategory = rows.filter((row) => row.category === category);
    const [previewImage] = inCategory.flatMap((row) =>
      parseImages(row.imagesJson),
    );

    return {
      category,
      slug: category.toLowerCase().replace(/\s+/g, "-"),
      productCount: inCategory.length,
      previewImage: previewImage ?? FALLBACK_IMAGE,
    };
  });
}

/** Every active slug, for generateStaticParams on the product route. */
export async function listProductSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  const rows = await prisma.product.findMany({
    where: { isActive: true },
    select: { slug: true },
  });

  return rows.map((row) => row.slug);
}
