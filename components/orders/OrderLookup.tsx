"use client";

import { useState, type FormEvent } from "react";
import type { ApiResult } from "@/lib/api";
import type { OrderLookupResult } from "@/lib/orders";
import {
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  type PaymentMethod,
} from "@/lib/constants";
import { formatBdt } from "@/lib/money";

export function OrderLookup() {
  const [order, setOrder] = useState<OrderLookupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSearching) return;

    const formData = new FormData(event.currentTarget);
    setIsSearching(true);
    setError(null);

    try {
      const response = await fetch("/api/orders/lookup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: formData.get("orderNumber"),
          phone: formData.get("phone"),
        }),
      });

      const result: ApiResult<OrderLookupResult> = await response.json();

      if (!result.ok) {
        setOrder(null);
        setError(result.error);
        return;
      }

      setOrder(result.data);
    } catch {
      setOrder(null);
      setError("We could not reach the server. Please try again.");
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <form onSubmit={handleSubmit} className="border border-hairline p-6">
        <p className="text-sm leading-relaxed text-ink-soft">
          Enter your order number and the mobile number you ordered with.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="orderNumber" className="block text-sm text-ink-soft">
              Order number
            </label>
            <input
              id="orderNumber"
              name="orderNumber"
              required
              placeholder="AUR-2026-0001"
              className="mt-1.5 h-12 w-full border border-hairline bg-ivory px-3 text-sm uppercase placeholder:normal-case placeholder:text-ink-faint focus:border-clay focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="lookup-phone" className="block text-sm text-ink-soft">
              Mobile number
            </label>
            <input
              id="lookup-phone"
              name="phone"
              type="tel"
              inputMode="tel"
              required
              placeholder="01712345678"
              className="mt-1.5 h-12 w-full border border-hairline bg-ivory px-3 text-sm placeholder:text-ink-faint focus:border-clay focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isSearching}
          className="mt-5 w-full bg-ink px-6 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep disabled:bg-stone disabled:text-ink-faint sm:w-auto sm:px-10"
        >
          {isSearching ? "Looking…" : "Find my order"}
        </button>

        {error ? (
          <p role="alert" className="mt-4 border-l-2 border-danger bg-cream px-4 py-3 text-sm">
            {error}
          </p>
        ) : null}
      </form>

      {order ? <OrderDetail order={order} /> : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function OrderDetail({ order }: { order: OrderLookupResult }) {
  const paymentLabel =
    PAYMENT_METHOD_LABELS[order.paymentMethod as PaymentMethod] ??
    order.paymentMethod;

  return (
    <section aria-live="polite" className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-4">
        <h2 className="font-display text-title">{order.orderNumber}</h2>
        <span className="border border-ink px-3 py-1 text-xs uppercase tracking-[0.12em]">
          {ORDER_STATUS_LABELS[order.status]}
        </span>
      </div>

      <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-ink-faint">Placed</dt>
          <dd className="mt-0.5">
            {new Intl.DateTimeFormat("en-GB", {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(order.placedAt))}
          </dd>
        </div>
        <div>
          <dt className="text-ink-faint">Payment</dt>
          <dd className="mt-0.5">
            {paymentLabel} — {order.isPaid ? "confirmed" : "not yet confirmed"}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-ink-faint">Delivering to</dt>
          <dd className="mt-0.5 leading-relaxed">
            {order.customerName}, {order.address}, {order.district}
          </dd>
        </div>
      </dl>

      <h3 className="eyebrow mt-8">Items</h3>
      <ul className="mt-3 divide-y divide-hairline border-y border-hairline">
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

      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-ink-soft">Subtotal</dt>
          <dd className="tabular-nums">{formatBdt(order.subtotalMinor)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-soft">Delivery</dt>
          <dd className="tabular-nums">
            {order.shippingMinor === 0 ? "Free" : formatBdt(order.shippingMinor)}
          </dd>
        </div>
        <div className="flex justify-between border-t border-hairline pt-2 text-base font-medium">
          <dt>Total</dt>
          <dd className="tabular-nums">{formatBdt(order.totalMinor)}</dd>
        </div>
      </dl>

      <h3 className="eyebrow mt-10">Progress</h3>
      <ol className="mt-4 border-l border-hairline pl-6">
        {order.timeline.map((entry, index) => {
          const isLatest = index === order.timeline.length - 1;

          return (
            <li key={`${entry.status}-${String(entry.at)}`} className="relative pb-6 last:pb-0">
              <span
                aria-hidden="true"
                className={`absolute -left-[1.8125rem] top-1 h-2.5 w-2.5 rounded-pill ${
                  isLatest ? "bg-clay-deep" : "bg-stone"
                }`}
              />
              <p className="text-sm font-medium">
                {ORDER_STATUS_LABELS[entry.status]}
              </p>
              {entry.note ? (
                <p className="mt-0.5 text-xs text-ink-soft">{entry.note}</p>
              ) : null}
              <p className="mt-0.5 text-xs text-ink-faint">
                {new Intl.DateTimeFormat("en-GB", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(entry.at))}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
