import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/constants";

/**
 * Status is never conveyed by colour alone — the label is always present, so
 * the badge still reads correctly in monochrome or to a screen reader.
 */
const TONE: Record<OrderStatus, string> = {
  pending: "border-clay text-clay-deep",
  confirmed: "border-ink text-ink",
  packed: "border-ink text-ink",
  shipped: "border-ink text-ink",
  delivered: "border-success text-success",
  cancelled: "border-danger text-danger",
  returned: "border-danger text-danger",
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-block border px-2.5 py-1 text-xs uppercase tracking-[0.1em] ${TONE[status]}`}
    >
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
