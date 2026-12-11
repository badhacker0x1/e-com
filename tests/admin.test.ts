import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";

// revalidateTag needs a Next request scope that does not exist under Vitest.
// The call signature is covered by the type checker; what these tests care
// about is the database work around it.
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

// The auth guards read the session cookie through next/headers, which needs a
// request scope Vitest does not provide. This stands in for one.
const cookieJar = vi.hoisted(() => ({ session: undefined as string | undefined }));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.session === undefined
        ? undefined
        : { name, value: cookieJar.session },
    set: () => {},
    delete: () => {
      cookieJar.session = undefined;
    },
  }),
}));

function setSessionCookie(token: string | undefined) {
  cookieJar.session = token;
}

const { AppError } = await import("@/lib/api");
const { prisma } = await import("@/lib/db");
const { authenticate, hashPassword, requireAdmin, requireAdminPage } =
  await import("@/lib/auth");
const { createSessionToken, verifySessionToken } = await import("@/lib/session");
const { safeAdminRedirect } = await import("@/lib/redirects");
const { transitionOrder, markOrderPaid, getDashboardStats } = await import(
  "@/lib/admin"
);
const { createProduct, updateProduct, setProductActive } = await import(
  "@/lib/admin-products"
);
const { createOrder } = await import("@/lib/orders");
const { takaToMinor } = await import("@/lib/money");

const PASSWORD = "correct-horse-battery-staple";

async function resetDatabase() {
  await prisma.orderItem.deleteMany();
  await prisma.orderEvent.deleteMany();
  await prisma.order.deleteMany();
  await prisma.variant.deleteMany();
  await prisma.product.deleteMany();
  await prisma.adminUser.deleteMany();
}

async function seedAdmin(email = "owner@example.test") {
  return prisma.adminUser.create({
    data: {
      email,
      name: "Store Owner",
      passwordHash: await hashPassword(PASSWORD),
    },
  });
}

async function seedProduct(slug: string, stock: number) {
  return prisma.product.create({
    data: {
      slug,
      name: `Product ${slug}`,
      category: "Skin care",
      priceMinor: takaToMinor(500),
      stock,
      imagesJson: JSON.stringify(["/products/placeholder.svg"]),
    },
  });
}

async function placeOrder(
  productId: string,
  quantity = 1,
  paymentMethod: "cod" | "bkash" | "nagad" = "cod",
) {
  return createOrder({
    customerName: "Rumana Akter",
    phone: "01712345678",
    address: "House 12, Road 5, Dhanmondi",
    district: "Dhaka",
    paymentMethod,
    ...(paymentMethod === "cod" ? {} : { paymentRef: "TRX123456" }),
    lines: [{ productId, variantId: null, quantity }],
  } as Parameters<typeof createOrder>[0]);
}

beforeEach(resetDatabase);
afterAll(async () => {
  await resetDatabase();
  await prisma.$disconnect();
});

describe("authenticate", () => {
  test("accepts the correct email and password", async () => {
    const admin = await seedAdmin();

    const session = await authenticate("owner@example.test", PASSWORD);

    expect(session?.adminId).toBe(admin.id);
    expect(session?.name).toBe("Store Owner");
  });

  test("rejects a wrong password", async () => {
    await seedAdmin();
    expect(await authenticate("owner@example.test", "wrong")).toBeNull();
  });

  test("rejects an unknown email without throwing", async () => {
    await seedAdmin();
    expect(await authenticate("nobody@example.test", PASSWORD)).toBeNull();
  });

  test("ignores case and surrounding space in the email", async () => {
    await seedAdmin();
    const session = await authenticate("  OWNER@Example.test  ", PASSWORD);
    expect(session).not.toBeNull();
  });

  test("stores a hash, never the password itself", async () => {
    await seedAdmin();
    const stored = await prisma.adminUser.findFirstOrThrow();

    expect(stored.passwordHash).not.toContain(PASSWORD);
    expect(stored.passwordHash.startsWith("$2")).toBe(true);
  });
});

describe("session tokens", () => {
  const session = { adminId: "admin_1", email: "a@b.test", name: "Owner" };

  test("round-trips a session", async () => {
    const token = await createSessionToken(session);
    expect(await verifySessionToken(token)).toMatchObject(session);
  });

  test("rejects a tampered token", async () => {
    const token = await createSessionToken(session);
    const tampered = `${token.slice(0, -4)}AAAA`;

    expect(await verifySessionToken(tampered)).toBeNull();
  });

  test("rejects junk and missing tokens", async () => {
    expect(await verifySessionToken("not-a-jwt")).toBeNull();
    expect(await verifySessionToken(undefined)).toBeNull();
  });

  test("rejects a token signed with a different secret", async () => {
    const token = await createSessionToken(session);
    const realSecret = process.env.SESSION_SECRET;

    process.env.SESSION_SECRET = "x".repeat(40);
    const result = await verifySessionToken(token);
    process.env.SESSION_SECRET = realSecret;

    expect(result).toBeNull();
  });
});

describe("safeAdminRedirect", () => {
  test("keeps admin paths", () => {
    expect(safeAdminRedirect("/admin/orders?status=pending")).toBe(
      "/admin/orders?status=pending",
    );
  });

  test("refuses absolute URLs", () => {
    expect(safeAdminRedirect("https://evil.example/admin")).toBe("/admin");
  });

  test("refuses protocol-relative URLs", () => {
    expect(safeAdminRedirect("//evil.example")).toBe("/admin");
  });

  test("refuses backslash tricks and non-admin paths", () => {
    expect(safeAdminRedirect("/admin\\@evil.example")).toBe("/admin");
    expect(safeAdminRedirect("/checkout")).toBe("/admin");
  });

  test("falls back when absent", () => {
    expect(safeAdminRedirect(undefined)).toBe("/admin");
  });
});

describe("transitionOrder", () => {
  test("advances a legal step and records who did it", async () => {
    const product = await seedProduct("step", 10);
    const order = await placeOrder(product.id);

    await transitionOrder(order.orderNumber, "confirmed", "owner@example.test");

    const updated = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: order.orderNumber },
      include: { events: true },
    });

    expect(updated.status).toBe("confirmed");
    expect(updated.events).toHaveLength(2);
    expect(updated.events[1]?.fromStatus).toBe("pending");
    expect(updated.events[1]?.actor).toBe("owner@example.test");
  });

  test("refuses a move the state machine does not allow", async () => {
    const product = await seedProduct("skip", 10);
    const order = await placeOrder(product.id);

    await expect(
      transitionOrder(order.orderNumber, "delivered", "owner@example.test"),
    ).rejects.toThrow(AppError);

    const unchanged = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: order.orderNumber },
    });
    expect(unchanged.status).toBe("pending");
  });

  test("refuses to reopen a cancelled order", async () => {
    const product = await seedProduct("closed", 10);
    const order = await placeOrder(product.id);
    await transitionOrder(order.orderNumber, "cancelled", "owner@example.test");

    await expect(
      transitionOrder(order.orderNumber, "confirmed", "owner@example.test"),
    ).rejects.toThrow(AppError);
  });

  test("puts stock back when an order is cancelled", async () => {
    const product = await seedProduct("restock", 10);
    await placeOrder(product.id, 3);

    const afterOrder = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      select: { stock: true },
    });
    expect(afterOrder.stock).toBe(7);

    const order = await prisma.order.findFirstOrThrow();
    await transitionOrder(order.orderNumber, "cancelled", "owner@example.test");

    const afterCancel = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      select: { stock: true },
    });
    expect(afterCancel.stock).toBe(10);
  });

  test("puts stock back on a return after delivery", async () => {
    const product = await seedProduct("returned", 10);
    const order = await placeOrder(product.id, 2);

    for (const status of ["confirmed", "packed", "shipped", "delivered"] as const) {
      await transitionOrder(order.orderNumber, status, "owner@example.test");
    }
    await transitionOrder(order.orderNumber, "returned", "owner@example.test");

    const after = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      select: { stock: true },
    });
    expect(after.stock).toBe(10);
  });

  test("does not restock twice if the order is already closed", async () => {
    const product = await seedProduct("once", 10);
    const order = await placeOrder(product.id, 2);

    await transitionOrder(order.orderNumber, "cancelled", "owner@example.test");
    await expect(
      transitionOrder(order.orderNumber, "cancelled", "owner@example.test"),
    ).rejects.toThrow(AppError);

    const after = await prisma.product.findUniqueOrThrow({
      where: { id: product.id },
      select: { stock: true },
    });
    expect(after.stock).toBe(10);
  });
});

describe("markOrderPaid", () => {
  async function deliver(orderNumber: string) {
    for (const status of ["confirmed", "packed", "shipped", "delivered"] as const) {
      await transitionOrder(orderNumber, status, "owner@example.test");
    }
  }

  test("confirms a prepaid order before dispatch", async () => {
    const product = await seedProduct("prepaid", 10);
    const order = await placeOrder(product.id, 1, "bkash");

    await markOrderPaid(order.orderNumber, "owner@example.test");

    const updated = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: order.orderNumber },
    });
    expect(updated.isPaid).toBe(true);
  });

  test("refuses a second confirmation", async () => {
    const product = await seedProduct("twice", 10);
    const order = await placeOrder(product.id, 1, "bkash");

    await markOrderPaid(order.orderNumber, "owner@example.test");
    await expect(
      markOrderPaid(order.orderNumber, "owner@example.test"),
    ).rejects.toThrow(AppError);
  });

  test("refuses a cash order that has not been delivered yet", async () => {
    const product = await seedProduct("cash-early", 10);
    const order = await placeOrder(product.id);

    // No money has changed hands until the rider delivers, so recording it
    // would overstate takings. The UI hides the button; this is the rule.
    await expect(
      markOrderPaid(order.orderNumber, "owner@example.test"),
    ).rejects.toThrow(AppError);

    const unchanged = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: order.orderNumber },
    });
    expect(unchanged.isPaid).toBe(false);
  });

  test("accepts a cash order once delivered", async () => {
    const product = await seedProduct("cash-delivered", 10);
    const order = await placeOrder(product.id);
    await deliver(order.orderNumber);

    await markOrderPaid(order.orderNumber, "owner@example.test");

    const updated = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: order.orderNumber },
    });
    expect(updated.isPaid).toBe(true);
  });

  test("refuses a cancelled order", async () => {
    const product = await seedProduct("cash-cancelled", 10);
    const order = await placeOrder(product.id, 1, "bkash");
    await transitionOrder(order.orderNumber, "cancelled", "owner@example.test");

    await expect(
      markOrderPaid(order.orderNumber, "owner@example.test"),
    ).rejects.toThrow(AppError);
  });
});

describe("product management", () => {
  const input = {
    name: "New Serum",
    slug: "new-serum",
    category: "Skin care" as const,
    priceTaka: 899.5,
    stock: 12,
    isActive: true,
  };

  test("stores a decimal price as integer minor units", async () => {
    const id = await createProduct(input);

    const stored = await prisma.product.findUniqueOrThrow({ where: { id } });
    expect(stored.priceMinor).toBe(89950);
  });

  test("refuses a slug another product already uses", async () => {
    await createProduct(input);
    await expect(
      createProduct({ ...input, name: "Another" }),
    ).rejects.toThrow(AppError);
  });

  test("lets a product keep its own slug when edited", async () => {
    const id = await createProduct(input);
    await expect(
      updateProduct(id, { ...input, name: "Renamed Serum" }),
    ).resolves.not.toThrow();
  });

  test("hides a product instead of deleting it, preserving order history", async () => {
    const product = await seedProduct("sold", 10);
    const order = await placeOrder(product.id);

    await setProductActive(product.id, false);

    expect(await prisma.product.count()).toBe(1);
    const stored = await prisma.order.findUniqueOrThrow({
      where: { orderNumber: order.orderNumber },
      include: { items: true },
    });
    expect(stored.items[0]?.nameSnapshot).toBe("Product sold");
  });
});

describe("getDashboardStats", () => {
  test("excludes cancelled orders from revenue", async () => {
    const product = await seedProduct("stats", 20);
    const keep = await placeOrder(product.id, 1);
    const drop = await placeOrder(product.id, 1);

    await transitionOrder(drop.orderNumber, "cancelled", "owner@example.test");

    const stats = await getDashboardStats();
    expect(stats.revenueThisMonthMinor).toBe(keep.totalMinor);
  });
});

describe("admin guards: pages redirect, routes refuse", () => {
  /**
   * Regression: the admin dashboard showed "Something went wrong" instead of
   * a sign-in screen when a session's account no longer existed — a validly
   * signed cookie whose admin had been deleted, which proxy.ts cannot detect
   * because it only checks the signature. Pages threw, and a throw in a page
   * is a render crash rather than a status code.
   */
  test("a page guard redirects to login when the account is gone", async () => {
    // Arrange: a correctly signed token for an admin that no longer exists.
    const token = await createSessionToken({
      adminId: "deleted-admin-id",
      email: "gone@aurelle.test",
      name: "Removed Staff",
    });
    setSessionCookie(token);

    // Act + assert: redirect(), not a thrown AppError. next/navigation's
    // redirect throws a NEXT_REDIRECT sentinel that Next handles itself.
    await expect(requireAdminPage()).rejects.toMatchObject({
      digest: expect.stringContaining("NEXT_REDIRECT"),
    });
  });

  test("a route guard still refuses with 401 when the account is gone", async () => {
    const token = await createSessionToken({
      adminId: "deleted-admin-id",
      email: "gone@aurelle.test",
      name: "Removed Staff",
    });
    setSessionCookie(token);

    await expect(requireAdmin()).rejects.toMatchObject({ status: 401 });
  });

  test("both return the admin when the account still exists", async () => {
    const admin = await prisma.adminUser.create({
      data: {
        email: "present@aurelle.test",
        name: "Present Admin",
        passwordHash: await hashPassword(PASSWORD),
      },
    });
    const token = await createSessionToken({
      adminId: admin.id,
      email: admin.email,
      name: admin.name,
    });
    setSessionCookie(token);

    await expect(requireAdminPage()).resolves.toMatchObject({ email: admin.email });
    await expect(requireAdmin()).resolves.toMatchObject({ email: admin.email });
  });
});
