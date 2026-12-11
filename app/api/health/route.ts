import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Liveness check for the process manager and uptime monitoring.
 *
 * Touches the database rather than just returning 200: a Next server that is
 * up but cannot read its database is not actually serving the shop, and a
 * check that cannot tell those apart is worth very little.
 *
 * Deliberately leaks nothing — no version, no error detail, no table names.
 *
 * connection() is what keeps this honest. better-sqlite3 is a synchronous
 * driver, so without it the query runs at build time and the route is
 * prerendered: the check would then answer 200 from a cached response even
 * while the database was unreachable, which is worse than having no check.
 */
export async function GET() {
  await connection();

  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
