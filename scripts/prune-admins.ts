import "dotenv/config";
import { prisma } from "../lib/db";

/** Removes admin accounts other than the one named in ADMIN_EMAIL. */
async function main() {
  const keep = process.env.ADMIN_EMAIL;
  if (!keep) throw new Error("ADMIN_EMAIL is not set.");

  const { count } = await prisma.adminUser.deleteMany({
    where: { email: { not: keep } },
  });

  const remaining = await prisma.adminUser.findMany({ select: { email: true } });
  console.log(`Removed ${count} stale admin account(s).`);
  console.log("Remaining:", remaining.map((row) => row.email).join(", "));
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
