import { revalidateTag } from "next/cache";
import { z } from "zod";
import { AppError } from "./api";
import { CATALOG_TAG } from "./catalog";
import { CATEGORIES } from "./constants";
import { prisma } from "./db";
import { parseImages } from "./json";

/** Product management. Every write invalidates the cached storefront catalogue. */

const LOW_STOCK_THRESHOLD = 5;

export const productInputSchema = z.object({
  name: z.string().trim().min(2, "Give the product a name.").max(140),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(140)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Use lowercase letters, numbers and hyphens only.",
    ),
  brand: z.string().trim().max(80).optional(),
  category: z.enum(CATEGORIES, { message: "Choose a category." }),
  subcategory: z.string().trim().max(80).optional(),
  description: z.string().trim().max(4000).optional(),
  // Taka in the form; stored as integer poisha.
  priceTaka: z.coerce.number().positive("Price must be above zero.").max(10_000_000),
  compareAtTaka: z.coerce.number().positive().max(10_000_000).optional(),
  stock: z.coerce.number().int("Stock must be a whole number.").min(0).max(1_000_000),
  images: z.string().trim().max(4000).optional(),
  isActive: z.coerce.boolean().optional(),
  isFeatured: z.coerce.boolean().optional(),
});

export type ProductInput = z.infer<typeof productInputSchema>;

export type AdminProductRow = {
  id: string;
  slug: string;
  name: string;
  category: string;
  priceMinor: number;
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  isLowStock: boolean;
};

export async function listAdminProducts(options: {
  query?: string;
  lowStockOnly?: boolean;
}): Promise<AdminProductRow[]> {
  const query = options.query?.trim();

  const products = await prisma.product.findMany({
    where: {
      ...(options.lowStockOnly
        ? { stock: { lte: LOW_STOCK_THRESHOLD }, isActive: true }
        : {}),
      ...(query
        ? {
            OR: [
              { name: { contains: query } },
              { slug: { contains: query } },
              { brand: { contains: query } },
            ],
          }
        : {}),
    },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      category: true,
      priceMinor: true,
      stock: true,
      isActive: true,
      isFeatured: true,
    },
  });

  return products.map((product) => ({
    ...product,
    isLowStock: product.isActive && product.stock <= LOW_STOCK_THRESHOLD,
  }));
}

export async function getAdminProduct(id: string) {
  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) return null;

  return { ...product, images: parseImages(product.imagesJson) };
}

function toRecord(input: ProductInput) {
  return {
    name: input.name,
    slug: input.slug,
    brand: input.brand || null,
    category: input.category,
    subcategory: input.subcategory || null,
    description: input.description || null,
    // Money is stored as integer minor units; rounding here is the single
    // place a decimal taka figure becomes poisha.
    priceMinor: Math.round(input.priceTaka * 100),
    compareAtMinor: input.compareAtTaka
      ? Math.round(input.compareAtTaka * 100)
      : null,
    stock: input.stock,
    imagesJson: JSON.stringify(
      (input.images ?? "")
        .split(/[\n,]/)
        .map((value) => value.trim())
        .filter(Boolean),
    ),
    isActive: input.isActive ?? false,
    isFeatured: input.isFeatured ?? false,
  };
}

export async function createProduct(input: ProductInput): Promise<string> {
  const clash = await prisma.product.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });

  if (clash) {
    throw new AppError(`Another product already uses the slug "${input.slug}".`, 409);
  }

  const product = await prisma.product.create({ data: toRecord(input) });
  revalidateTag(CATALOG_TAG, "max");

  return product.id;
}

export async function updateProduct(
  id: string,
  input: ProductInput,
): Promise<void> {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) throw new AppError("Product not found.", 404);

  const clash = await prisma.product.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });

  if (clash && clash.id !== id) {
    throw new AppError(`Another product already uses the slug "${input.slug}".`, 409);
  }

  await prisma.product.update({ where: { id }, data: toRecord(input) });
  revalidateTag(CATALOG_TAG, "max");
}

/**
 * Products are deactivated, never deleted.
 *
 * Order items reference products, and a sold product must stay resolvable for
 * the order history to make sense. Deactivating hides it from the storefront
 * while leaving every past order intact.
 */
export async function setProductActive(
  id: string,
  isActive: boolean,
): Promise<void> {
  const existing = await prisma.product.findUnique({
    where: { id },
    select: { id: true },
  });

  if (!existing) throw new AppError("Product not found.", 404);

  await prisma.product.update({ where: { id }, data: { isActive } });
  revalidateTag(CATALOG_TAG, "max");
}
