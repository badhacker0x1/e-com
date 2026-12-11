import { Suspense } from "react";
import Link from "next/link";
import { getDashboardStats, listOrders } from "@/lib/admin";
import { requireAdminPage } from "@/lib/auth";
import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { formatBdt } from "@/lib/money";
import { OrdersTable } from "@/components/admin/OrdersTable";

export const metadata = { title: "Overview" };

export default function AdminDashboardPage() {
  return (
    <div>
      <h1 className="font-display text-display font-light leading-tight">
        Overview
      </h1>

      <Suspense fallback={<StatsSkeleton />}>
        <Stats />
      </Suspense>

      <div className="mt-12 flex items-baseline justify-between">
        <h2 className="font-display text-title">Latest orders</h2>
        <Link
          href="/admin/orders"
          className="text-sm underline decoration-clay/50 underline-offset-4 hover:text-clay-deep"
        >
          All orders
        </Link>
      </div>

      <Suspense fallback={<p className="mt-4 text-sm text-ink-faint">Loading…</p>}>
        <RecentOrders />
      </Suspense>
    </div>
  );
}

async function Stats() {
  await requireAdminPage();
  const stats = await getDashboardStats();

  const tiles = [
    { label: "Orders today", value: String(stats.ordersToday) },
    {
      label: ORDER_STATUS_LABELS.pending,
      value: String(stats.pendingCount),
      href: "/admin/orders?status=pending",
    },
    {
      label: "Payments to confirm",
      value: String(stats.unconfirmedPrepaid),
      emphasis: stats.unconfirmedPrepaid > 0,
    },
    {
      label: "Revenue this month",
      value: formatBdt(stats.revenueThisMonthMinor),
    },
    {
      label: "Low stock",
      value: String(stats.lowStockCount),
      href: "/admin/products?lowStock=1",
      emphasis: stats.lowStockCount > 0,
    },
  ];

  return (
    <dl className="mt-8 grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-5">
      {tiles.map((tile) => {
        const body = (
          <div className="h-full bg-ivory p-5">
            <dt className="text-xs uppercase tracking-[0.12em] text-ink-faint">
              {tile.label}
            </dt>
            <dd
              className={`mt-2 font-display text-3xl tabular-nums ${
                tile.emphasis ? "text-clay-deep" : ""
              }`}
            >
              {tile.value}
            </dd>
          </div>
        );

        return (
          <div key={tile.label}>
            {tile.href ? (
              <Link
                href={tile.href}
                className="block h-full transition-colors duration-[160ms] hover:bg-cream"
              >
                {body}
              </Link>
            ) : (
              body
            )}
          </div>
        );
      })}
    </dl>
  );
}

async function RecentOrders() {
  await requireAdminPage();
  const { rows } = await listOrders({ page: 1 });

  return <OrdersTable rows={rows.slice(0, 8)} />;
}

function StatsSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="mt-8 grid gap-px border border-hairline bg-hairline sm:grid-cols-2 lg:grid-cols-5"
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="h-[6.5rem] animate-pulse bg-ivory" />
      ))}
    </div>
  );
}
