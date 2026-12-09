"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ApiResult } from "@/lib/api";
import type { PricedCart } from "@/lib/pricing";
import { formatBdt, FREE_SHIPPING_THRESHOLD_MINOR } from "@/lib/money";
import { lineKey, useCart, type CartLine } from "./use-cart";

type CheckStatus = "idle" | "checking" | "error";

export function CartContents() {
  const { lines, isReady, setQuantity, removeLine, subtotalMinor } = useCart();

  const [priced, setPriced] = useState<PricedCart | null>(null);
  const [status, setStatus] = useState<CheckStatus>("idle");

  // Re-pricing runs once per visit. The user's own edits afterwards are local;
  // the server prices authoritatively again when the order is placed.
  const hasCheckedRef = useRef(false);

  useEffect(() => {
    if (!isReady || hasCheckedRef.current) return;
    if (lines.length === 0) {
      hasCheckedRef.current = true;
      return;
    }

    hasCheckedRef.current = true;
    const controller = new AbortController();

    async function revalidate(snapshot: CartLine[]) {
      setStatus("checking");

      try {
        const response = await fetch("/api/cart/validate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            lines: snapshot.map((line) => ({
              productId: line.productId,
              variantId: line.variantId,
              quantity: line.quantity,
            })),
          }),
        });

        const result: ApiResult<PricedCart> = await response.json();

        if (!result.ok) {
          setStatus("error");
          return;
        }

        setPriced(result.data);
        setStatus("idle");

        // Bring the local cart in line with what the server allows.
        for (const gone of result.data.removed) {
          removeLine(lineKey(gone));
        }
        for (const line of result.data.lines) {
          if (line.issues.includes("quantity-reduced")) {
            setQuantity(lineKey(line), line.quantity);
          }
        }
      } catch {
        if (controller.signal.aborted) return;
        setStatus("error");
      }
    }

    void revalidate(lines);

    return () => controller.abort();
  }, [isReady, lines, removeLine, setQuantity]);

  const livePriceByKey = new Map(
    (priced?.lines ?? []).map((line) => [lineKey(line), line.unitPriceMinor]),
  );

  if (!isReady) {
    return <p className="py-20 text-center text-ink-faint">Loading your cart…</p>;
  }

  if (lines.length === 0) {
    return (
      <div className="border border-dashed border-hairline px-6 py-24 text-center">
        <p className="font-display text-3xl">Your cart is empty</p>
        <p className="mt-3 text-sm text-ink-soft">
          Browse the catalogue and add something you like.
        </p>
        <Link
          href="/shop"
          className="mt-8 inline-block bg-ink px-8 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
        >
          Shop all
        </Link>
      </div>
    );
  }

  const amountToFreeShipping = FREE_SHIPPING_THRESHOLD_MINOR - subtotalMinor;

  return (
    <div className="grid gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-16">
      <div>
        {priced?.removed.length ? (
          <div
            role="status"
            className="mb-6 border-l-2 border-warning bg-cream px-4 py-3 text-sm"
          >
            <p className="font-medium">Some items were removed</p>
            <ul className="mt-1 list-disc pl-5 text-ink-soft">
              {priced.removed.map((gone) => (
                <li key={`${gone.productId}:${gone.variantId ?? ""}`}>
                  {gone.name} —{" "}
                  {gone.reason === "sold-out" ? "sold out" : "no longer available"}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {status === "error" ? (
          <p role="status" className="mb-6 border-l-2 border-danger bg-cream px-4 py-3 text-sm">
            We could not confirm live prices just now. Your total will be
            confirmed when you place the order.
          </p>
        ) : null}

        <ul className="divide-y divide-hairline border-y border-hairline">
          {lines.map((line) => {
            const key = lineKey(line);
            const unitPriceMinor = livePriceByKey.get(key) ?? line.priceMinor;
            const hasNewPrice = unitPriceMinor !== line.priceMinor;

            return (
              <li key={key} className="flex gap-4 py-5">
                <Link
                  href={`/product/${line.slug}`}
                  className="relative h-28 w-24 shrink-0 overflow-hidden bg-cream"
                >
                  <Image
                    src={line.image}
                    alt={line.name}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                </Link>

                <div className="flex flex-1 flex-col">
                  <Link
                    href={`/product/${line.slug}`}
                    className="font-display text-lg leading-snug hover:text-clay-deep"
                  >
                    {line.name}
                  </Link>

                  {line.variantName ? (
                    <p className="mt-0.5 text-xs text-ink-faint">{line.variantName}</p>
                  ) : null}

                  <p className="mt-1 text-sm tabular-nums text-ink-soft">
                    {formatBdt(unitPriceMinor)}
                    {hasNewPrice ? (
                      <span className="ml-2 text-xs text-warning">price updated</span>
                    ) : null}
                  </p>

                  <div className="mt-auto flex items-center gap-4 pt-3">
                    <div className="flex items-center border border-hairline">
                      <button
                        type="button"
                        onClick={() => setQuantity(key, line.quantity - 1)}
                        aria-label={`Decrease quantity of ${line.name}`}
                        className="h-10 w-10 text-sm"
                      >
                        <span aria-hidden="true">&minus;</span>
                      </button>
                      <span className="w-8 text-center text-sm tabular-nums">
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity(key, line.quantity + 1)}
                        aria-label={`Increase quantity of ${line.name}`}
                        className="h-10 w-10 text-sm"
                      >
                        <span aria-hidden="true">+</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeLine(key)}
                      className="text-xs uppercase tracking-[0.12em] text-ink-faint underline underline-offset-4 hover:text-danger"
                    >
                      Remove
                    </button>
                  </div>
                </div>

                <p className="w-24 shrink-0 text-right text-sm font-medium tabular-nums">
                  {formatBdt(unitPriceMinor * line.quantity)}
                </p>
              </li>
            );
          })}
        </ul>
      </div>

      <aside aria-labelledby="summary-heading" className="lg:sticky lg:top-32 lg:self-start">
        <div className="bg-cream p-6">
          <h2 id="summary-heading" className="font-display text-title">
            Summary
          </h2>

          <dl className="mt-5 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="tabular-nums">{formatBdt(subtotalMinor)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">Delivery</dt>
              <dd className="text-ink-faint">Calculated at checkout</dd>
            </div>
          </dl>

          {amountToFreeShipping > 0 ? (
            <p className="mt-4 border-t border-hairline pt-4 text-xs leading-relaxed text-ink-soft">
              Add {formatBdt(amountToFreeShipping)} more for free delivery.
            </p>
          ) : (
            <p className="mt-4 border-t border-hairline pt-4 text-xs text-success">
              Free delivery applied.
            </p>
          )}

          <Link
            href="/checkout"
            className="mt-6 block bg-ink px-6 py-4 text-center text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
          >
            Checkout
          </Link>

          <Link
            href="/shop"
            className="mt-3 block text-center text-xs uppercase tracking-[0.12em] text-ink-faint underline underline-offset-4 hover:text-ink"
          >
            Continue shopping
          </Link>
        </div>
      </aside>
    </div>
  );
}
