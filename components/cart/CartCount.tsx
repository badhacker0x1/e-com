"use client";

import Link from "next/link";
import { useCart } from "./use-cart";

/**
 * Header cart link. Renders the count only once localStorage has been read,
 * so the server HTML and the first client render match.
 */
export function CartCount() {
  const { totalQuantity, isReady } = useCart();
  const hasItems = isReady && totalQuantity > 0;

  return (
    <Link
      href="/cart"
      className="group relative inline-flex items-center gap-2 text-sm transition-colors duration-[160ms] hover:text-clay-deep"
      aria-label={
        hasItems ? `Cart, ${totalQuantity} item${totalQuantity === 1 ? "" : "s"}` : "Cart, empty"
      }
    >
      <span>Cart</span>
      <span
        aria-hidden="true"
        className={`inline-flex h-5 min-w-5 items-center justify-center rounded-pill px-1.5 text-xs tabular-nums transition-colors duration-[160ms] ${
          hasItems ? "bg-ink text-ivory" : "bg-sand text-ink-faint"
        }`}
      >
        {isReady ? totalQuantity : 0}
      </span>
    </Link>
  );
}
