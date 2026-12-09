import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { prisma } from "@/lib/db";
import { priceCart } from "@/lib/pricing";
import { takaToMinor, SHIPPING_OUTSIDE_DHAKA_MINOR } from "@/lib/money";

/**
 * priceCart is the only thing standing between a tampered localStorage and a
 * wrong charge, so it is tested against a real database rather than mocks.
 */

async function resetDatabase() {
  await prisma.orderItem.deleteMany();
  await prisma.orderEvent.deleteMany();
  await prisma.order.deleteMany();
  await prisma.variant.deleteMany();
  await prisma.product.deleteMany();
}

type SeedOptions = {
  priceTaka?: number;
  stock?: number;
  isActive?: boolean;
};

async function seedProduct(
  slug: string,
  { priceTaka = 500, stock = 10, isActive = true }: SeedOptions = {},
) {
  return prisma.product.create({
    data: {
      slug,
      name: `Product ${slug}`,
      category: "Skin care",
      priceMinor: takaToMinor(priceTaka),
      stock,
      isActive,
      imagesJson: JSON.stringify(["/products/placeholder.svg"]),
    },
  });
}

beforeEach(resetDatabase);
afterAll(async () => {
  await resetDatabase();
  await prisma.$disconnect();
});

describe("priceCart", () => {
  test("prices from the database, ignoring anything the client claims", async () => {
    const product = await seedProduct("serum", { priceTaka: 890 });

    const priced = await priceCart({
      lines: [{ productId: product.id, variantId: null, quantity: 2 }],
    });

    expect(priced.lines).toHaveLength(1);
    expect(priced.lines[0]?.unitPriceMinor).toBe(takaToMinor(890));
    expect(priced.lines[0]?.lineTotalMinor).toBe(takaToMinor(1780));
    expect(priced.subtotalMinor).toBe(takaToMinor(1780));
  });

  test("drops a product that has been deactivated", async () => {
    const product = await seedProduct("retired", { isActive: false });

    const priced = await priceCart({
      lines: [{ productId: product.id, variantId: null, quantity: 1 }],
    });

    expect(priced.lines).toHaveLength(0);
    expect(priced.removed[0]?.reason).toBe("unavailable");
    expect(priced.subtotalMinor).toBe(0);
    expect(priced.hasChanges).toBe(true);
  });

  test("drops a product that is out of stock", async () => {
    const product = await seedProduct("empty", { stock: 0 });

    const priced = await priceCart({
      lines: [{ productId: product.id, variantId: null, quantity: 1 }],
    });

    expect(priced.lines).toHaveLength(0);
    expect(priced.removed[0]?.reason).toBe("sold-out");
  });

  test("drops a line whose product no longer exists at all", async () => {
    const priced = await priceCart({
      lines: [{ productId: "does-not-exist", variantId: null, quantity: 1 }],
    });

    expect(priced.lines).toHaveLength(0);
    expect(priced.removed[0]?.reason).toBe("unavailable");
  });

  test("reduces quantity to the stock on hand and flags it", async () => {
    const product = await seedProduct("scarce", { priceTaka: 100, stock: 3 });

    const priced = await priceCart({
      lines: [{ productId: product.id, variantId: null, quantity: 9 }],
    });

    expect(priced.lines[0]?.quantity).toBe(3);
    expect(priced.lines[0]?.issues).toContain("quantity-reduced");
    expect(priced.subtotalMinor).toBe(takaToMinor(300));
    expect(priced.hasChanges).toBe(true);
  });

  test("uses a variant's own price when it overrides the product price", async () => {
    const product = await seedProduct("foundation", { priceTaka: 1000 });
    const variant = await prisma.variant.create({
      data: {
        productId: product.id,
        name: "Deep",
        priceMinor: takaToMinor(1290),
        stock: 5,
      },
    });

    const priced = await priceCart({
      lines: [{ productId: product.id, variantId: variant.id, quantity: 1 }],
    });

    expect(priced.lines[0]?.unitPriceMinor).toBe(takaToMinor(1290));
    expect(priced.lines[0]?.variantName).toBe("Deep");
  });

  test("falls back to the product price when a variant sets none", async () => {
    const product = await seedProduct("lipstick", { priceTaka: 520 });
    const variant = await prisma.variant.create({
      data: { productId: product.id, name: "Rosewood", stock: 4 },
    });

    const priced = await priceCart({
      lines: [{ productId: product.id, variantId: variant.id, quantity: 1 }],
    });

    expect(priced.lines[0]?.unitPriceMinor).toBe(takaToMinor(520));
  });

  test("checks stock on the chosen variant, not the parent product", async () => {
    const product = await seedProduct("polish", { priceTaka: 280, stock: 99 });
    const variant = await prisma.variant.create({
      data: { productId: product.id, name: "Milk Tea", stock: 0 },
    });

    const priced = await priceCart({
      lines: [{ productId: product.id, variantId: variant.id, quantity: 1 }],
    });

    expect(priced.lines).toHaveLength(0);
    expect(priced.removed[0]?.reason).toBe("sold-out");
  });

  test("drops a line pointing at a variant that was deleted", async () => {
    const product = await seedProduct("mascara");

    const priced = await priceCart({
      lines: [
        { productId: product.id, variantId: "ghost-variant", quantity: 1 },
      ],
    });

    expect(priced.lines).toHaveLength(0);
    expect(priced.removed[0]?.reason).toBe("unavailable");
  });

  test("adds shipping only once a district is known", async () => {
    const product = await seedProduct("mist", { priceTaka: 300 });
    const lines = [{ productId: product.id, variantId: null, quantity: 1 }];

    const withoutDistrict = await priceCart({ lines });
    expect(withoutDistrict.shippingMinor).toBeNull();
    expect(withoutDistrict.totalMinor).toBe(takaToMinor(300));

    const withDistrict = await priceCart({ lines }, "Sylhet");
    expect(withDistrict.shippingMinor).toBe(SHIPPING_OUTSIDE_DHAKA_MINOR);
    expect(withDistrict.totalMinor).toBe(
      takaToMinor(300) + SHIPPING_OUTSIDE_DHAKA_MINOR,
    );
  });

  test("reports no changes for a clean cart", async () => {
    const product = await seedProduct("clean", { stock: 10 });

    const priced = await priceCart({
      lines: [{ productId: product.id, variantId: null, quantity: 2 }],
    });

    expect(priced.hasChanges).toBe(false);
    expect(priced.removed).toHaveLength(0);
  });
});
