import type { Prisma } from "./generated/prisma/client";
import { prisma } from "./db";
import { parseImages } from "./json";
import { shippingForOrder } from "./money";
import type { CartInput } from "./validation";

/**
 * The single server-side authority on what a cart costs.
 *
 * Never cached and never trusting a client-supplied price: every unit price and
 * stock level is re-read here. Both the cart review step and order creation go
 * through this function, so they can never disagree about a total.
 */

export type LineIssue =
  | "unavailable"
  | "sold-out"
  | "quantity-reduced"
  | "price-changed";

export type PricedLine = {
  productId: string;
  variantId: string | null;
  slug: string;
  name: string;
  variantName: string | null;
  image: string | null;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
  issues: LineIssue[];
};

export type RemovedLine = {
  productId: string;
  variantId: string | null;
  name: string;
  reason: Extract<LineIssue, "unavailable" | "sold-out">;
};

export type PricedCart = {
  lines: PricedLine[];
  removed: RemovedLine[];
  subtotalMinor: number;
  /** null until a district is known. */
  shippingMinor: number | null;
  totalMinor: number;
  hasChanges: boolean;
};

/** Prisma client or an open transaction — order creation prices inside one. */
export type DbClient = Prisma.TransactionClient | typeof prisma;

export async function priceCart(
  input: CartInput,
  district?: string | null,
  client: DbClient = prisma,
): Promise<PricedCart> {
  const productIds = [...new Set(input.lines.map((line) => line.productId))];

  const products = await client.product.findMany({
    where: { id: { in: productIds } },
    select: {
      id: true,
      slug: true,
      name: true,
      priceMinor: true,
      stock: true,
      isActive: true,
      imagesJson: true,
      variants: {
        select: {
          id: true,
          name: true,
          priceMinor: true,
          stock: true,
          isActive: true,
        },
      },
    },
  });

  const productById = new Map(products.map((product) => [product.id, product]));

  const lines: PricedLine[] = [];
  const removed: RemovedLine[] = [];

  for (const requested of input.lines) {
    const product = productById.get(requested.productId);

    if (!product || !product.isActive) {
      removed.push({
        productId: requested.productId,
        variantId: requested.variantId,
        name: product?.name ?? "An item",
        reason: "unavailable",
      });
      continue;
    }

    const variant = requested.variantId
      ? product.variants.find((candidate) => candidate.id === requested.variantId)
      : undefined;

    // A variant that has since been removed or deactivated.
    if (requested.variantId && (!variant || !variant.isActive)) {
      removed.push({
        productId: product.id,
        variantId: requested.variantId,
        name: product.name,
        reason: "unavailable",
      });
      continue;
    }

    const availableStock = variant ? variant.stock : product.stock;

    if (availableStock <= 0) {
      removed.push({
        productId: product.id,
        variantId: variant?.id ?? null,
        name: variant ? `${product.name} — ${variant.name}` : product.name,
        reason: "sold-out",
      });
      continue;
    }

    const issues: LineIssue[] = [];
    const quantity = Math.min(requested.quantity, availableStock);
    if (quantity < requested.quantity) issues.push("quantity-reduced");

    const unitPriceMinor = variant?.priceMinor ?? product.priceMinor;
    const [firstImage] = parseImages(product.imagesJson);

    lines.push({
      productId: product.id,
      variantId: variant?.id ?? null,
      slug: product.slug,
      name: product.name,
      variantName: variant?.name ?? null,
      image: firstImage ?? null,
      unitPriceMinor,
      quantity,
      lineTotalMinor: unitPriceMinor * quantity,
      issues,
    });
  }

  const subtotalMinor = lines.reduce((sum, line) => sum + line.lineTotalMinor, 0);
  const shippingMinor = district ? shippingForOrder(district, subtotalMinor) : null;

  return {
    lines,
    removed,
    subtotalMinor,
    shippingMinor,
    totalMinor: subtotalMinor + (shippingMinor ?? 0),
    hasChanges:
      removed.length > 0 || lines.some((line) => line.issues.length > 0),
  };
}

