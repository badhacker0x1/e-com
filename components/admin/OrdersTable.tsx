import Link from "next/link";
import type { OrderListRow } from "@/lib/admin";
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/lib/constants";
import { formatBdt } from "@/lib/money";
import { StatusBadge } from "./StatusBadge";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export function OrdersTable({ rows }: { rows: OrderListRow[] }) {
  if (rows.length === 0) {
    return (
      <p className="mt-4 border border-dashed border-hairline px-6 py-16 text-center text-sm text-ink-soft">
        No orders match this view.
      </p>
    );
  }

  return (
    <div className="mt-4 overflow-x-auto border border-hairline">
      <table className="w-full min-w-[56rem] border-collapse text-sm">
        <caption className="sr-only">Orders</caption>
        <thead>
          <tr className="border-b border-hairline bg-cream text-left">
            <Th>Order</Th>
            <Th>Customer</Th>
            <Th>Placed</Th>
            <Th>Payment</Th>
            <Th>Status</Th>
            <Th className="text-right">Total</Th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.orderNumber}
              className="border-b border-hairline last:border-0 hover:bg-cream"
            >
              <td className="px-4 py-3">
                <Link
                  href={`/admin/orders/${row.orderNumber}`}
                  className="underline decoration-clay/40 underline-offset-4 hover:text-clay-deep"
                >
                  {row.orderNumber}
                </Link>
                <span className="ml-2 text-xs text-ink-faint">
                  {row.itemCount} item{row.itemCount === 1 ? "" : "s"}
                </span>
              </td>
              <td className="px-4 py-3">
                {row.customerName}
                <span className="block text-xs text-ink-faint">
                  {row.phone} · {row.district}
                </span>
              </td>
              <td className="px-4 py-3 text-ink-soft">
                {dateFormat.format(new Date(row.placedAt))}
              </td>
              <td className="px-4 py-3">
                {PAYMENT_METHOD_LABELS[row.paymentMethod as PaymentMethod] ??
                  row.paymentMethod}
                <span
                  className={`block text-xs ${
                    row.isPaid ? "text-ink-faint" : "text-clay-deep"
                  }`}
                >
                  {row.isPaid ? "paid" : "unpaid"}
                </span>
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={row.status} />
                <span className="sr-only">{ORDER_STATUS_LABELS[row.status]}</span>
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {formatBdt(row.totalMinor)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Th({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={`px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] text-ink-faint ${className}`}
    >
      {children}
    </th>
  );
}
