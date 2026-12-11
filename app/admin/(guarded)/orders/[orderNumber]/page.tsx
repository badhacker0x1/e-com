import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getOrderByNumber } from "@/lib/admin";
import { requireAdminPage } from "@/lib/auth";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PREPAID_METHODS,
  type OrderStatus,
  type PaymentMethod,
} from "@/lib/constants";
import { formatBdt } from "@/lib/money";
import { OrderActions } from "@/components/admin/OrderActions";
import { StatusBadge } from "@/components/admin/StatusBadge";

export const metadata = { title: "Order" };

const stamp = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
});

export default function AdminOrderPage({
  params,
}: PageProps<"/admin/orders/[orderNumber]">) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-faint">Loading…</p>}>
      <OrderDetail params={params} />
    </Suspense>
  );
}

async function OrderDetail({
  params,
}: Pick<PageProps<"/admin/orders/[orderNumber]">, "params">) {
  await requireAdminPage();

  const { orderNumber } = await params;
  const order = await getOrderByNumber(orderNumber);

  if (!order) notFound();

  const paymentLabel =
    PAYMENT_METHOD_LABELS[order.paymentMethod as PaymentMethod] ??
    order.paymentMethod;
  const isPrepaid = PREPAID_METHODS.includes(order.paymentMethod as PaymentMethod);
  // Mirrors the rule enforced in markOrderPaid: prepaid any time, cash only
  // once the rider has delivered and collected it.
  const canMarkPaid =
    !order.isPaid && (isPrepaid || order.status === "delivered");

  return (
    <div>
      <Link
        href="/admin/orders"
        className="text-sm underline decoration-clay/50 underline-offset-4 hover:text-clay-deep"
      >
        ← All orders
      </Link>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <h1 className="font-display text-display font-light leading-tight">
          {order.orderNumber}
        </h1>
        <StatusBadge status={order.status} />
        {!order.isPaid ? (
          <span className="border border-clay px-2.5 py-1 text-xs uppercase tracking-[0.1em] text-clay-deep">
            Unpaid
          </span>
        ) : null}
      </div>

      <p className="mt-2 text-sm text-ink-faint">
        Placed {stamp.format(new Date(order.createdAt))}
      </p>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <section>
            <h2 className="eyebrow">Items</h2>
            <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-4 py-3 text-sm">
                  <span>
                    {item.nameSnapshot}
                    {item.variantSnapshot ? (
                      <span className="text-ink-faint"> — {item.variantSnapshot}</span>
                    ) : null}
                    <span className="text-ink-faint"> × {item.quantity}</span>
                    {item.productId === null ? (
                      <span className="ml-2 text-xs text-ink-faint">
                        (product since deleted)
                      </span>
                    ) : null}
                  </span>
                  <span className="tabular-nums">{formatBdt(item.lineTotalMinor)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 text-sm">
              <Row label="Subtotal" value={formatBdt(order.subtotalMinor)} />
              <Row
                label="Delivery"
                value={
                  order.shippingMinor === 0 ? "Free" : formatBdt(order.shippingMinor)
                }
              />
              {order.discountMinor > 0 ? (
                <Row label="Discount" value={`−${formatBdt(order.discountMinor)}`} />
              ) : null}
              <div className="flex justify-between border-t border-hairline pt-2 text-base font-medium">
                <dt>Total</dt>
                <dd className="tabular-nums">{formatBdt(order.totalMinor)}</dd>
              </div>
            </dl>
          </section>

          <section className="mt-10">
            <h2 className="eyebrow">Actions</h2>
            <OrderActions
              orderNumber={order.orderNumber}
              allowedTransitions={order.allowedTransitions}
              canMarkPaid={canMarkPaid}
            />
          </section>

          <section className="mt-10">
            <h2 className="eyebrow">History</h2>
            <ol className="mt-4 border-l border-hairline pl-6">
              {order.events.map((event, index) => (
                <li key={event.id} className="relative pb-6 last:pb-0">
                  <span
                    aria-hidden="true"
                    className={`absolute -left-[1.8125rem] top-1 h-2.5 w-2.5 rounded-pill ${
                      index === order.events.length - 1 ? "bg-clay-deep" : "bg-stone"
                    }`}
                  />
                  <p className="text-sm font-medium">
                    {event.fromStatus && event.fromStatus !== event.toStatus
                      ? `${ORDER_STATUS_LABELS[event.fromStatus as OrderStatus]} → ${ORDER_STATUS_LABELS[event.toStatus as OrderStatus]}`
                      : ORDER_STATUS_LABELS[event.toStatus as OrderStatus]}
                  </p>
                  {event.note ? (
                    <p className="mt-0.5 text-xs text-ink-soft">{event.note}</p>
                  ) : null}
                  <p className="mt-0.5 text-xs text-ink-faint">
                    {stamp.format(new Date(event.createdAt))}
                    {event.actor ? ` · ${event.actor}` : ""}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="lg:sticky lg:top-8 lg:self-start">
          <div className="bg-cream p-6">
            <h2 className="eyebrow">Customer</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <Field label="Name" value={order.customerName} />
              <Field label="Phone" value={order.phone} />
              {order.email ? <Field label="Email" value={order.email} /> : null}
              <Field label="District" value={order.district} />
              <Field label="Address" value={order.address} />
              {order.note ? <Field label="Customer note" value={order.note} /> : null}
            </dl>

            <h2 className="eyebrow mt-8">Payment</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <Field label="Method" value={paymentLabel} />
              <Field label="Status" value={order.isPaid ? "Confirmed" : "Not confirmed"} />
              {order.paymentRef ? (
                <Field label="Transaction ID" value={order.paymentRef} />
              ) : null}
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.1em] text-ink-faint">{label}</dt>
      <dd className="mt-0.5 leading-relaxed">{value}</dd>
    </div>
  );
}
