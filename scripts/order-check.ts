import "dotenv/config";
import { prisma } from "../lib/db";
import { formatBdt } from "../lib/money";

/** Prints the most recent order. Useful for eyeballing checkout results. */
async function main() {
  const order = await prisma.order.findFirst({
    include: { items: true, events: true },
    orderBy: { createdAt: "desc" },
  });

  if (!order) {
    console.log("No orders yet.");
    return;
  }

  console.log(`${order.orderNumber} | ${order.status} | ${formatBdt(order.totalMinor)}`);
  console.log(`  customer: ${order.customerName} ${order.phone} (${order.district})`);
  console.log(`  payment:  ${order.paymentMethod} | paid: ${order.isPaid} | ref: ${order.paymentRef ?? "-"}`);
  console.log(`  money:    subtotal ${formatBdt(order.subtotalMinor)} + shipping ${formatBdt(order.shippingMinor)}`);
  console.log(`  items:    ${order.items.map((i) => `${i.nameSnapshot} x${i.quantity} @ ${formatBdt(i.unitPriceMinor)}`).join("; ")}`);
  console.log(`  events:   ${order.events.map((e) => e.toStatus).join(" -> ")}`);

  const serum = await prisma.product.findUnique({
    where: { slug: "hydra-boost-hyaluronic-serum" },
    select: { stock: true },
  });
  console.log(`  serum stock now: ${serum?.stock} (seeded 40)`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
