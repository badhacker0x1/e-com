import { afterAll, beforeEach, describe, expect, test } from "vitest";
import { AppError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { createOrder, lookupOrder } from "@/lib/orders";
import { takaToMinor, SHIPPING_INSIDE_DHAKA_MINOR } from "@/lib/money";
import type { CheckoutInput } from "@/lib/validation";

async function resetDatabase() {
  await prisma.orderItem.deleteMany();
  await prisma.orderEvent.deleteMany();
  await prisma.order.deleteMany();
  await prisma.variant.deleteMany();
  await prisma.product.deleteMany();
}

async function seedProduct(slug: string, priceTaka: number, stock: number) {
  return prisma.product.create({
    data: {
      slug,
      name: `Product ${slug}`,
      category: "Skin care",
      priceMinor: takaToMinor(priceTaka),
      stock,
      imagesJson: JSON.stringify(["/products/placeholder.svg"]),
    },
  });
}

function checkoutFor(
  productId: string,
  quantity: number,
  overrides: Partial<CheckoutInput> = {},
): CheckoutInput {
  return {
    customerName: "Rumana Akter",
    phone: "01712345678",
    address: "House 12, Road 5, Dhanmondi, near the lake",
    district: "Dhaka",
    paymentMethod: "cod",
    lines: [{ productId, variantId: null, quantity }],
    ...overrides,
  } as CheckoutInput;
}

beforeEach(resetDatabase);
afterAll(async () => {
  await resetDatabase();
  await prisma.$disconnect();
});

describe("createOrder", () => {
  test("computes the total from the database and records the order", async () => {
    const product = await seedProduct("serum", 890, 10);

    const order = await createOrder(checkoutFor(product.id, 2));

    expect(order.subtotalMinor).toBe(takaToMinor(1780));
    expect(order.shippingMinor).toBe(SHIPPING_INSIDE_DHAKA_MINOR);
    expect(order.totalMinor).toBe(takaToMinor(1780) + SHIPPING_INSIDE_DHAKA_MINOR);
    expect(order.status).toBe("pending");
    expect(order.items).toHaveLength(1);
    expect(order.items[0]?.quantity).toBe(2);
  });

  test("decrements stock by the quantity ordered", async () => {
    const product = await seedProduct("cream", 500, 10);

    await createOrder(checkoutFor(product.id, 3));

    const after = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      select: { stock: true },
    });
    expect(after.stock).toBe(7);
  });

  test("issues sequential, human-readable order numbers", async () => {
    const product = await seedProduct("mist", 300, 50);
    const year = new Date().getFullYear();

    const first = await createOrder(checkoutFor(product.id, 1));
    const second = await createOrder(checkoutFor(product.id, 1));

    expect(first.orderNumber).toBe(`AUR-${year}-0001`);
    expect(second.orderNumber).toBe(`AUR-${year}-0002`);
  });

  test("writes an opening history event", async () => {
    const product = await seedProduct("oil", 640, 5);

    const order = await createOrder(checkoutFor(product.id, 1));

    const events = await prisma.orderEvent.findMany({
      where: { order: { orderNumber: order.orderNumber } },
    });
    expect(events).toHaveLength(1);
    expect(events[0]?.toStatus).toBe("pending");
    expect(events[0]?.actor).toBe("customer");
  });

  test("refuses rather than silently reducing a quantity that exceeds stock", async () => {
    const product = await seedProduct("scarce", 400, 2);

    await expect(createOrder(checkoutFor(product.id, 5))).rejects.toThrow(
      AppError,
    );

    // And nothing was written or decremented.
    expect(await prisma.order.count()).toBe(0);
    const after = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      select: { stock: true },
    });
    expect(after.stock).toBe(2);
  });

  test("refuses when a product was deactivated after it was added", async () => {
    const product = await seedProduct("retired", 400, 5);
    await prisma.product.update({
      where: { id: product.id },
      data: { isActive: false },
    });

    await expect(createOrder(checkoutFor(product.id, 1))).rejects.toThrow(
      AppError,
    );
    expect(await prisma.order.count()).toBe(0);
  });

  test("does not oversell the last unit under concurrent checkout", async () => {
    const product = await seedProduct("last-one", 1000, 1);

    const results = await Promise.allSettled([
      createOrder(checkoutFor(product.id, 1)),
      createOrder(checkoutFor(product.id, 1)),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");

    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const after = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      select: { stock: true },
    });
    expect(after.stock).toBe(0);
    expect(await prisma.order.count()).toBe(1);
  });

  test("rolls back the whole order when one line of several fails", async () => {
    const good = await seedProduct("plenty", 300, 10);
    const bad = await seedProduct("none-left", 300, 0);

    const input = checkoutFor(good.id, 1, {
      lines: [
        { productId: good.id, variantId: null, quantity: 1 },
        { productId: bad.id, variantId: null, quantity: 1 },
      ],
    });

    await expect(createOrder(input)).rejects.toThrow(AppError);

    expect(await prisma.order.count()).toBe(0);
    const stillThere = await prisma.product.findUniqueOrThrow({
      where: { id: good.id },
      select: { stock: true },
    });
    expect(stillThere.stock).toBe(10);
  });

  test("keeps a transaction id for prepaid orders and drops it for cash", async () => {
    const product = await seedProduct("paid", 500, 10);

    await createOrder(
      checkoutFor(product.id, 1, {
        paymentMethod: "bkash",
        paymentRef: "9F3KD72LMP",
      }),
    );
    const prepaid = await prisma.order.findFirstOrThrow({
      orderBy: { createdAt: "desc" },
    });
    expect(prepaid.paymentRef).toBe("9F3KD72LMP");
    // Prepaid is never trusted as settled until the owner confirms it.
    expect(prepaid.isPaid).toBe(false);

    await createOrder(
      checkoutFor(product.id, 1, { paymentMethod: "cod", paymentRef: "ignored" }),
    );
    const cod = await prisma.order.findFirstOrThrow({
      orderBy: { createdAt: "desc" },
    });
    expect(cod.paymentRef).toBeNull();
  });

  test("snapshots the item name so later product edits do not rewrite history", async () => {
    const product = await seedProduct("renamed", 450, 5);
    const order = await createOrder(checkoutFor(product.id, 1));

    await prisma.product.update({
      where: { id: product.id },
      data: { name: "A Completely Different Name", priceMinor: takaToMinor(9999) },
    });

    const found = await lookupOrder(order.orderNumber, "01712345678");
    expect(found?.items[0]?.name).toBe("Product renamed");
    expect(found?.items[0]?.unitPriceMinor).toBe(takaToMinor(450));
  });
});

describe("lookupOrder", () => {
  test("finds an order when the number and phone both match", async () => {
    const product = await seedProduct("findable", 500, 5);
    const order = await createOrder(checkoutFor(product.id, 1));

    const found = await lookupOrder(order.orderNumber, "01712345678");

    expect(found?.orderNumber).toBe(order.orderNumber);
    expect(found?.timeline).toHaveLength(1);
  });

  test("returns nothing when the phone does not match the order", async () => {
    const product = await seedProduct("private", 500, 5);
    const order = await createOrder(checkoutFor(product.id, 1));

    const found = await lookupOrder(order.orderNumber, "01999999999");

    expect(found).toBeNull();
  });

  test("is case-insensitive about the order number", async () => {
    const product = await seedProduct("case", 500, 5);
    const order = await createOrder(checkoutFor(product.id, 1));

    const found = await lookupOrder(order.orderNumber.toLowerCase(), "01712345678");

    expect(found?.orderNumber).toBe(order.orderNumber);
  });
});
