import { Suspense } from "react";
import Link from "next/link";
import { listOrders } from "@/lib/admin";
import { requireAdminPage } from "@/lib/auth";
import { ALL_ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";
import { OrdersTable } from "@/components/admin/OrdersTable";

export const metadata = { title: "Orders" };

export default function AdminOrdersPage({
  searchParams,
}: PageProps<"/admin/orders">) {
  return (
    <div>
      <h1 className="font-display text-display font-light leading-tight">
        Orders
      </h1>

      <Suspense fallback={<p className="mt-8 text-sm text-ink-faint">Loading…</p>}>
        <OrdersView searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OrdersView({
  searchParams,
}: Pick<PageProps<"/admin/orders">, "searchParams">) {
  await requireAdminPage();

  const params = await searchParams;
  const query = single(params.q);
  const statusParam = single(params.status);
  const status = isOrderStatus(statusParam) ? statusParam : undefined;
  const page = Number.parseInt(single(params.page) ?? "1", 10) || 1;

  const { rows, total, pageCount } = await listOrders({ query, status, page });

  return (
    <>
      <form method="get" className="mt-8 flex flex-wrap items-end gap-3">
        <div className="min-w-[16rem] flex-1">
          <label htmlFor="q" className="block text-xs uppercase tracking-[0.12em] text-ink-faint">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={query ?? ""}
            placeholder="Order number, phone or name"
            className="mt-1.5 h-11 w-full border border-hairline bg-ivory px-3 text-sm placeholder:text-ink-faint focus:border-clay focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="status" className="block text-xs uppercase tracking-[0.12em] text-ink-faint">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={status ?? ""}
            className="mt-1.5 h-11 border border-hairline bg-ivory px-3 text-sm focus:border-clay focus:outline-none"
          >
            <option value="">All</option>
            {ALL_ORDER_STATUSES.map((value) => (
              <option key={value} value={value}>
                {ORDER_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          className="h-11 bg-ink px-6 text-sm uppercase tracking-[0.12em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
        >
          Filter
        </button>

        {query || status ? (
          <Link
            href="/admin/orders"
            className="h-11 self-end px-3 text-sm leading-[2.75rem] underline decoration-clay/50 underline-offset-4 hover:text-clay-deep"
          >
            Clear
          </Link>
        ) : null}
      </form>

      <p className="mt-6 text-sm text-ink-faint">
        {total} order{total === 1 ? "" : "s"}
        {pageCount > 1 ? ` · page ${page} of ${pageCount}` : ""}
      </p>

      <OrdersTable rows={rows} />

      {pageCount > 1 ? (
        <nav aria-label="Pagination" className="mt-6 flex gap-3 text-sm">
          {page > 1 ? (
            <Link
              href={pageHref(query, status, page - 1)}
              className="underline decoration-clay/50 underline-offset-4 hover:text-clay-deep"
            >
              ← Previous
            </Link>
          ) : null}
          {page < pageCount ? (
            <Link
              href={pageHref(query, status, page + 1)}
              className="underline decoration-clay/50 underline-offset-4 hover:text-clay-deep"
            >
              Next →
            </Link>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}

function pageHref(
  query: string | undefined,
  status: OrderStatus | undefined,
  page: number,
): string {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (status) params.set("status", status);
  params.set("page", String(page));
  return `/admin/orders?${params.toString()}`;
}

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isOrderStatus(value: string | undefined): value is OrderStatus {
  return (
    value !== undefined &&
    (ALL_ORDER_STATUSES as readonly string[]).includes(value)
  );
}
