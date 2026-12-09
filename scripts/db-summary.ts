import "dotenv/config";
import { prisma } from "../lib/db";
import { CATEGORIES, nextStatuses } from "../lib/constants";
import { parseImages, parseSpecs } from "../lib/json";
import { discountPercent, formatBdt, shippingForOrder } from "../lib/money";

/** Prints a snapshot of the catalogue. Handy after seeding or importing. */
async function main() {
  const counts = await prisma.product.groupBy({
    by: ["category"],
    _count: { _all: true },
  });

  console.log("Catalogue by category");
  for (const category of CATEGORIES) {
    const row = counts.find((entry) => entry.category === category);
    console.log(`  ${category.padEnd(14)} ${row?._count._all ?? 0}`);
  }

  const lipstick = await prisma.product.findFirstOrThrow({
    where: { slug: "velvet-matte-liquid-lipstick" },
    include: { variants: true },
  });

  const percentOff = discountPercent(
    lipstick.priceMinor,
    lipstick.compareAtMinor,
  );

  console.log(`\nSample: ${lipstick.name}`);
  console.log(
    `  ${formatBdt(lipstick.priceMinor)}` +
      (lipstick.compareAtMinor
        ? ` (was ${formatBdt(lipstick.compareAtMinor)}, ${percentOff}% off)`
        : ""),
  );
  console.log(`  variants: ${lipstick.variants.map((v) => v.name).join(", ")}`);
  console.log(`  images:   ${parseImages(lipstick.imagesJson).join(", ")}`);

  const serum = await prisma.product.findFirstOrThrow({
    where: { slug: "hydra-boost-hyaluronic-serum" },
  });
  console.log(`  specs:    ${parseSpecs(serum.specsJson).length} rows on serum`);

  console.log("\nShipping rules");
  console.log(`  Dhaka,  ৳500 cart: ${formatBdt(shippingForOrder("Dhaka", 50000))}`);
  console.log(`  Sylhet, ৳500 cart: ${formatBdt(shippingForOrder("Sylhet", 50000))}`);
  console.log(`  Sylhet, ৳2500 cart: ${formatBdt(shippingForOrder("Sylhet", 250000))} (free over ৳2000)`);

  console.log("\nStatus transitions");
  for (const status of ["pending", "shipped", "delivered", "cancelled"] as const) {
    const allowed = nextStatuses(status);
    console.log(`  ${status.padEnd(10)} -> ${allowed.length ? allowed.join(", ") : "(terminal)"}`);
  }

  const orders = await prisma.order.count();
  const admins = await prisma.adminUser.count();
  console.log(`\nOrders: ${orders} | Admin accounts: ${admins}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
