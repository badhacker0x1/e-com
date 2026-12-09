import Link from "next/link";
import type { CreatedOrder } from "@/lib/orders";
import { BRAND } from "@/lib/brand";
import { PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/lib/constants";
import { formatBdt } from "@/lib/money";

type OrderConfirmationProps = { order: CreatedOrder };

export function OrderConfirmation({ order }: OrderConfirmationProps) {
  const paymentLabel =
    PAYMENT_METHOD_LABELS[order.paymentMethod as PaymentMethod] ??
    order.paymentMethod;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="border border-hairline bg-cream p-8 text-center">
        <p className="eyebrow">Order placed</p>
        <h1 className="mt-4 font-display text-display font-light leading-tight">
          Thank you, {order.customerName.split(" ")[0]}
        </h1>

        <p className="mt-5 text-sm text-ink-soft">Your order number is</p>
        <p className="mt-1 font-display text-3xl tracking-wide">
          {order.orderNumber}
        </p>
        <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-ink-soft">
          Save this number. You will need it, along with your phone number, to
          track the order. We will call you on {order.phone} to confirm.
        </p>
      </div>

      <div className="mt-8 border border-hairline p-6">
        <h2 className="eyebrow">Summary</h2>

        <ul className="mt-4 divide-y divide-hairline">
          {order.items.map((item) => (
            <li
              key={`${item.name}-${item.variantName ?? "default"}`}
              className="flex justify-between gap-4 py-3 text-sm"
            >
              <span>
                {item.name}
                {item.variantName ? (
                  <span className="text-ink-faint"> — {item.variantName}</span>
                ) : null}
                <span className="text-ink-faint"> × {item.quantity}</span>
              </span>
              <span className="tabular-nums">{formatBdt(item.lineTotalMinor)}</span>
            </li>
          ))}
        </ul>

        <dl className="mt-4 space-y-2 border-t border-hairline pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-soft">Subtotal</dt>
            <dd className="tabular-nums">{formatBdt(order.subtotalMinor)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-soft">Delivery to {order.district}</dt>
            <dd className="tabular-nums">
              {order.shippingMinor === 0 ? "Free" : formatBdt(order.shippingMinor)}
            </dd>
          </div>
          <div className="flex justify-between border-t border-hairline pt-2 text-base font-medium">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatBdt(order.totalMinor)}</dd>
          </div>
          <div className="flex justify-between pt-1">
            <dt className="text-ink-soft">Payment</dt>
            <dd>{paymentLabel}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link
          href="/orders"
          className="bg-ink px-7 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
        >
          Track this order
        </Link>
        <Link
          href="/shop"
          className="px-7 py-3.5 text-sm uppercase tracking-[0.14em] underline decoration-clay/50 underline-offset-[6px] hover:text-clay-deep"
        >
          Continue shopping
        </Link>
      </div>

      <p className="mt-8 text-center text-xs text-ink-faint">
        Questions? Call {BRAND.supportPhone} or email {BRAND.supportEmail}.
      </p>
    </div>
  );
}
