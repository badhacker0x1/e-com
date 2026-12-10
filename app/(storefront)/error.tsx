"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BRAND } from "@/lib/brand";

/**
 * Catches anything thrown while rendering a shop page.
 *
 * The storefront is full of streamed Suspense boundaries; without a boundary
 * above them a single failed database read takes out the whole page with
 * Next's default error screen. A shopper gets this instead, and keeps the
 * header, footer and a way onward.
 */
export default function StorefrontError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Replace with a real error reporter (Sentry) before launch.
    console.error("Storefront error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl px-gutter py-section text-center">
      <p className="eyebrow">Something went wrong</p>
      <h1 className="mt-4 font-display text-display font-light leading-tight">
        We hit a problem
      </h1>
      <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-ink-soft">
        This is on us, not you. Try again in a moment — and if it keeps
        happening, call {BRAND.supportPhone} and we will take your order over
        the phone.
      </p>

      {error.digest ? (
        <p className="mt-4 text-xs text-ink-faint">
          Reference: {error.digest}
        </p>
      ) : null}

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <button
          type="button"
          onClick={reset}
          className="bg-ink px-7 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
        >
          Try again
        </button>
        <Link
          href="/"
          className="px-7 py-3.5 text-sm uppercase tracking-[0.14em] underline decoration-clay/50 underline-offset-[6px] hover:text-clay-deep"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
