import { revalidateTag } from "next/cache";
import { AppError } from "./api";
import { CATALOG_TAG } from "./catalog";
import {
  ALL_ORDER_STATUSES,
  PREPAID_METHODS,
  nextStatuses,
  type OrderStatus,
  type PaymentMethod,
} from "./constants";
import { prisma } from "./db";

/**
 * Admin reads and writes.
 *
 * Nothing here is cached: the whole point of the dashboard is to show the
 * current state of the shop. The storefront's cached catalogue is invalidated
 * through CATALOG_TAG whenever a write changes what shoppers see.
 */

const ORDERS_PER_PAGE = 25;

/** Statuses that release reserved stock back to inventory. */
const STOCK_RESTORING_STATUSES: readonly OrderStatus[] = [
  "cancelled",
  "returned",
];

export type DashboardStats = {
  ordersToday: number;
  pendingCount: number;
  unconfirmedPrepaid: number;
  revenueThisMonthMinor: number;
  lowStockCount: number;
};

export async function getDashboardStats(): Promise<DashboardStats> {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [ordersToday, pendingCount, unconfirmedPrepaid, revenue, lowStockCount] =
    await Promise.all([
      prisma.order.count({ where: { createdAt: { gte: startOfToday } } }),
      prisma.order.count({ where: { status: "pending" } }),
      prisma.order.count({
        where: {
          isPaid: false,
          paymentMethod: { in: ["bkash", "nagad"] },
          status: { notIn: ["cancelled", "returned"] },
        },
      }),
      prisma.order.aggregate({
        _sum: { totalMinor: true },
        where: {
          createdAt: { gte: startOfMonth },
          // Cancelled and returned orders are not revenue.
          status: { notIn: ["cancelled", "returned"] },
        },
      }),
      prisma.product.count({ where: { isActive: true, stock: { lte: 5 } } }),
    ]);

  return {
    ordersToday,
    pendingCount,
    unconfirmedPrepaid,
    revenueThisMonthMinor: revenue._sum.totalMinor ?? 0,
    lowStockCount,
  };
}

export type OrderListFilters = {
  query?: string;
  status?: OrderStatus;
  page?: number;
};

export type OrderListRow = {
  orderNumber: string;
  customerName: string;
  phone: string;
  district: string;
  status: OrderStatus;
  paymentMethod: string;
  isPaid: boolean;
  totalMinor: number;
  itemCount: number;
  placedAt: Date;
};

export async function listOrders(filters: OrderListFilters): Promise<{
  rows: OrderListRow[];
  total: number;
  page: number;
  pageCount: number;
}> {
  const page = Math.max(1, filters.page ?? 1);
  const query = filters.query?.trim();

  const where = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(query
      ? {
          OR: [
            { orderNumber: { contains: query } },
            { phone: { contains: query } },
            { customerName: { contains: query } },
          ],
        }
      : {}),
  };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * ORDERS_PER_PAGE,
      take: ORDERS_PER_PAGE,
      select: {
        orderNumber: true,
        customerName: true,
        phone: true,
        district: true,
        status: true,
        paymentMethod: true,
        isPaid: true,
        totalMinor: true,
        createdAt: true,
        _count: { select: { items: true } },
      },
    }),
  ]);

  return {
    rows: orders.map((order) => ({
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      phone: order.phone,
      district: order.district,
      status: order.status as OrderStatus,
      paymentMethod: order.paymentMethod,
      isPaid: order.isPaid,
      totalMinor: order.totalMinor,
      itemCount: order._count.items,
      placedAt: order.createdAt,
    })),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / ORDERS_PER_PAGE)),
  };
}

export async function getOrderByNumber(orderNumber: string) {
  const order = await prisma.order.findUnique({
    where: { orderNumber: orderNumber.toUpperCase() },
    include: {
      items: true,
      events: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!order) return null;

  return {
    ...order,
    status: order.status as OrderStatus,
    allowedTransitions: nextStatuses(order.status as OrderStatus),
  };
}

/**
 * Moves an order to a new status.
 *
 * The allowed moves come from nextStatuses(), so the state machine is enforced
 * on the server — an admin cannot jump a cancelled order back to shipped by
 * crafting a request, whatever the UI offers. Cancelling or returning an order
 * puts its stock back, otherwise inventory silently drifts down with every
 * cancellation.
 */
export async function transitionOrder(
  orderNumber: string,
  toStatus: OrderStatus,
  actor: string,
  note?: string,
): Promise<void> {
  if (!ALL_ORDER_STATUSES.includes(toStatus)) {
    throw new AppError("Unknown order status.", 400);
  }

  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { orderNumber: orderNumber.toUpperCase() },
      include: { items: true },
    });

    if (!order) throw new AppError("Order not found.", 404);

    const current = order.status as OrderStatus;

    if (!nextStatuses(current).includes(toStatus)) {
      throw new AppError(
        `An order that is ${current} cannot move to ${toStatus}.`,
        409,
      );
    }

    await tx.order.update({
      where: { id: order.id },
      data: { status: toStatus },
    });

    await tx.orderEvent.create({
      data: {
        orderId: order.id,
        fromStatus: current,
        toStatus,
        note: note?.trim() || null,
        actor,
      },
    });

    if (STOCK_RESTORING_STATUSES.includes(toStatus)) {
      for (const item of order.items) {
        if (item.variantId) {
          await tx.variant.updateMany({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        } else if (item.productId) {
          await tx.product.updateMany({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
        }
      }
    }
  });

  // Stock changed, so the cached catalogue is stale. "max" serves stale
  // content while it refreshes in the background rather than blocking the
  // next shopper; checkout re-reads stock from the database regardless, so a
  // briefly stale listing cannot oversell.
  revalidateTag(CATALOG_TAG, "max");
}

/**
 * Records that payment has been received.
 *
 * When money may be recorded depends on the method, and the rule is enforced
 * here rather than by hiding a button:
 *  - Prepaid (bKash/Nagad): any time, since the customer paid before dispatch
 *    and the owner is confirming the transaction id.
 *  - Cash on delivery: only once the order is delivered. Before that no cash
 *    has changed hands, and marking it paid would overstate takings and break
 *    reconciliation against what riders hand in.
 * A closed order can never be marked paid.
 */
export async function markOrderPaid(
  orderNumber: string,
  actor: string,
): Promise<void> {
  const order = await prisma.order.findUnique({
    where: { orderNumber: orderNumber.toUpperCase() },
    select: { id: true, isPaid: true, status: true, paymentMethod: true },
  });

  if (!order) throw new AppError("Order not found.", 404);
  if (order.isPaid) throw new AppError("This order is already marked paid.", 409);

  const status = order.status as OrderStatus;

  if (status === "cancelled" || status === "returned") {
    throw new AppError(
      `An order that is ${status} cannot be marked paid.`,
      409,
    );
  }

  const isPrepaid = PREPAID_METHODS.includes(
    order.paymentMethod as PaymentMethod,
  );

  if (!isPrepaid && status !== "delivered") {
    throw new AppError(
      "A cash-on-delivery order can only be marked paid once it has been delivered.",
      409,
    );
  }

  await prisma.$transaction([
    prisma.order.update({
      where: { id: order.id },
      data: { isPaid: true },
    }),
    prisma.orderEvent.create({
      data: {
        orderId: order.id,
        fromStatus: order.status,
        toStatus: order.status,
        note: "Payment confirmed by admin.",
        actor,
      },
    }),
  ]);
}
