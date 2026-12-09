import { AppError } from "./api";
import { ORDER_NUMBER_PREFIX, PREPAID_METHODS, type OrderStatus } from "./constants";
import { prisma } from "./db";
import { priceCart } from "./pricing";
import type { CheckoutInput } from "./validation";

/**
 * Order creation.
 *
 * Everything happens in one transaction: prices are re-read, stock is
 * decremented under a guard, and the order plus its first history event are
 * written together. If any line has gone out of stock between the cart page
 * and the submit, the whole thing rolls back rather than overselling.
 */

const ORDER_NUMBER_ATTEMPTS = 5;

export type CreatedOrder = {
  orderNumber: string;
  customerName: string;
  phone: string;
  district: string;
  paymentMethod: string;
  status: OrderStatus;
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
  placedAt: Date;
  items: {
    name: string;
    variantName: string | null;
    quantity: number;
    unitPriceMinor: number;
    lineTotalMinor: number;
  }[];
};

export async function createOrder(input: CheckoutInput): Promise<CreatedOrder> {
  return prisma.$transaction(async (tx) => {
    // Re-price inside the transaction: this is the figure the customer is
    // charged, derived only from database rows.
    const priced = await priceCart(
      { lines: input.lines },
      input.district,
      tx,
    );

    if (priced.lines.length === 0) {
      throw new AppError("Your cart is empty.", 400);
    }

    // Any divergence from what the customer saw — a removed item or a reduced
    // quantity — sends them back to review rather than silently charging for
    // a different basket than the one they agreed to.
    if (priced.hasChanges) {
      throw new AppError(
        "Your cart changed since you last viewed it. Please review it and try again.",
        409,
      );
    }

    // Guarded decrements. `updateMany` with a stock floor means a concurrent
    // order cannot take the same unit — if count is 0, someone beat us to it.
    for (const line of priced.lines) {
      const result = line.variantId
        ? await tx.variant.updateMany({
            where: { id: line.variantId, stock: { gte: line.quantity } },
            data: { stock: { decrement: line.quantity } },
          })
        : await tx.product.updateMany({
            where: { id: line.productId, stock: { gte: line.quantity } },
            data: { stock: { decrement: line.quantity } },
          });

      if (result.count === 0) {
        throw new AppError(
          `${line.name} sold out while you were checking out. Please review your cart.`,
          409,
        );
      }
    }

    const shippingMinor = priced.shippingMinor ?? 0;
    const totalMinor = priced.subtotalMinor + shippingMinor;
    const orderNumber = await nextOrderNumber(tx);

    const order = await tx.order.create({
      data: {
        orderNumber,
        customerName: input.customerName,
        phone: input.phone,
        email: input.email || null,
        address: input.address,
        district: input.district,
        note: input.note || null,
        paymentMethod: input.paymentMethod,
        paymentRef: PREPAID_METHODS.includes(input.paymentMethod)
          ? (input.paymentRef ?? null)
          : null,
        // Prepaid orders stay unpaid until the shop owner confirms the
        // transaction id in the admin dashboard.
        isPaid: false,
        subtotalMinor: priced.subtotalMinor,
        shippingMinor,
        discountMinor: 0,
        totalMinor,
        status: "pending",
        items: {
          create: priced.lines.map((line) => ({
            productId: line.productId,
            variantId: line.variantId,
            nameSnapshot: line.name,
            variantSnapshot: line.variantName,
            imageSnapshot: line.image,
            unitPriceMinor: line.unitPriceMinor,
            quantity: line.quantity,
            lineTotalMinor: line.lineTotalMinor,
          })),
        },
        events: {
          create: {
            toStatus: "pending",
            note: "Order placed by customer.",
            actor: "customer",
          },
        },
      },
      include: { items: true },
    });

    return {
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      phone: order.phone,
      district: order.district,
      paymentMethod: order.paymentMethod,
      status: order.status as OrderStatus,
      subtotalMinor: order.subtotalMinor,
      shippingMinor: order.shippingMinor,
      totalMinor: order.totalMinor,
      placedAt: order.createdAt,
      items: order.items.map((item) => ({
        name: item.nameSnapshot,
        variantName: item.variantSnapshot,
        quantity: item.quantity,
        unitPriceMinor: item.unitPriceMinor,
        lineTotalMinor: item.lineTotalMinor,
      })),
    };
  });
}

/**
 * Human-readable and sequential within a year: AUR-2026-0001.
 *
 * Shop owners read these out over the phone, so a random string would be a
 * poor fit. The unique constraint on orderNumber is the real guard; this
 * retries if two orders are created at the same instant.
 */
async function nextOrderNumber(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `${ORDER_NUMBER_PREFIX}-${year}-`;

  for (let attempt = 0; attempt < ORDER_NUMBER_ATTEMPTS; attempt += 1) {
    const latest = await tx.order.findFirst({
      where: { orderNumber: { startsWith: prefix } },
      orderBy: { orderNumber: "desc" },
      select: { orderNumber: true },
    });

    const lastSequence = latest
      ? Number.parseInt(latest.orderNumber.slice(prefix.length), 10)
      : 0;

    const candidate = `${prefix}${String(lastSequence + 1 + attempt).padStart(4, "0")}`;

    const clash = await tx.order.findUnique({
      where: { orderNumber: candidate },
      select: { id: true },
    });

    if (!clash) return candidate;
  }

  throw new AppError("Could not allocate an order number. Please try again.", 503);
}

export type OrderLookupResult = {
  orderNumber: string;
  status: OrderStatus;
  placedAt: Date;
  customerName: string;
  district: string;
  address: string;
  paymentMethod: string;
  isPaid: boolean;
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
  items: {
    name: string;
    variantName: string | null;
    quantity: number;
    unitPriceMinor: number;
    lineTotalMinor: number;
  }[];
  timeline: { status: OrderStatus; note: string | null; at: Date }[];
};

/**
 * Looks an order up by number AND phone. Requiring both means an order number
 * alone — which is guessable, being sequential — does not expose a customer's
 * name, address or basket.
 */
export async function lookupOrder(
  orderNumber: string,
  phone: string,
): Promise<OrderLookupResult | null> {
  const order = await prisma.order.findFirst({
    where: {
      orderNumber: orderNumber.trim().toUpperCase(),
      phone: phone.trim(),
    },
    include: {
      items: true,
      events: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!order) return null;

  return {
    orderNumber: order.orderNumber,
    status: order.status as OrderStatus,
    placedAt: order.createdAt,
    customerName: order.customerName,
    district: order.district,
    address: order.address,
    paymentMethod: order.paymentMethod,
    isPaid: order.isPaid,
    subtotalMinor: order.subtotalMinor,
    shippingMinor: order.shippingMinor,
    totalMinor: order.totalMinor,
    items: order.items.map((item) => ({
      name: item.nameSnapshot,
      variantName: item.variantSnapshot,
      quantity: item.quantity,
      unitPriceMinor: item.unitPriceMinor,
      lineTotalMinor: item.lineTotalMinor,
    })),
    timeline: order.events.map((event) => ({
      status: event.toStatus as OrderStatus,
      note: event.note,
      at: event.createdAt,
    })),
  };
}
