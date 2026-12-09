"use client";

import { useState } from "react";
import type { ProductDetailView } from "@/lib/catalog";
import { MAX_QUANTITY_PER_LINE } from "@/lib/constants";
import { formatBdt } from "@/lib/money";
import { useCart } from "./use-cart";

type AddToCartProps = { product: ProductDetailView };

const FEEDBACK_TIMEOUT_MS = 2400;

export function AddToCart({ product }: AddToCartProps) {
  const { addLine } = useCart();

  const hasVariants = product.variants.length > 0;
  const firstAvailable = product.variants.find((variant) => !variant.isSoldOut);

  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    firstAvailable?.id ?? null,
  );
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);

  const selectedVariant =
    product.variants.find((variant) => variant.id === selectedVariantId) ?? null;

  const effectivePriceMinor = selectedVariant?.priceMinor ?? product.priceMinor;
  const isUnavailable = hasVariants
    ? !selectedVariant || selectedVariant.isSoldOut
    : product.isSoldOut;

  function handleAdd() {
    if (isUnavailable) return;

    addLine(
      {
        productId: product.id,
        variantId: selectedVariant?.id ?? null,
        slug: product.slug,
        name: product.name,
        variantName: selectedVariant?.name ?? null,
        image: product.image,
        priceMinor: effectivePriceMinor,
      },
      quantity,
    );

    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), FEEDBACK_TIMEOUT_MS);
  }

  return (
    <div className="mt-8">
      {hasVariants ? (
        <fieldset>
          <legend className="eyebrow">
            Shade{selectedVariant ? `: ${selectedVariant.name}` : ""}
          </legend>
          <div className="mt-3 flex flex-wrap gap-2">
            {product.variants.map((variant) => {
              const isSelected = variant.id === selectedVariantId;

              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={variant.isSoldOut}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedVariantId(variant.id)}
                  className={`border px-4 py-2.5 text-sm transition-colors duration-[160ms] ${
                    isSelected
                      ? "border-ink bg-ink text-ivory"
                      : "border-hairline hover:border-clay"
                  } ${
                    variant.isSoldOut
                      ? "cursor-not-allowed text-ink-faint line-through opacity-50"
                      : ""
                  }`}
                >
                  {variant.name}
                  {variant.isSoldOut ? (
                    <span className="sr-only"> (sold out)</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <div className="mt-7 flex flex-wrap items-stretch gap-3">
        <div className="flex items-center border border-hairline">
          <button
            type="button"
            onClick={() => setQuantity((current) => Math.max(1, current - 1))}
            disabled={quantity <= 1}
            aria-label="Decrease quantity"
            className="h-12 w-12 text-lg disabled:text-ink-faint disabled:opacity-40"
          >
            <span aria-hidden="true">&minus;</span>
          </button>
          <span
            aria-live="polite"
            aria-label={`Quantity ${quantity}`}
            className="w-10 text-center text-sm tabular-nums"
          >
            {quantity}
          </span>
          <button
            type="button"
            onClick={() =>
              setQuantity((current) => Math.min(MAX_QUANTITY_PER_LINE, current + 1))
            }
            disabled={quantity >= MAX_QUANTITY_PER_LINE}
            aria-label="Increase quantity"
            className="h-12 w-12 text-lg disabled:text-ink-faint disabled:opacity-40"
          >
            <span aria-hidden="true">+</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleAdd}
          disabled={isUnavailable}
          className="h-12 flex-1 min-w-[220px] bg-ink px-8 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep disabled:cursor-not-allowed disabled:bg-stone disabled:text-ink-faint"
        >
          {isUnavailable
            ? "Sold out"
            : `Add to cart · ${formatBdt(effectivePriceMinor * quantity)}`}
        </button>
      </div>

      {/* Announced to screen readers as well as shown visually. */}
      <p role="status" aria-live="polite" className="mt-3 h-5 text-sm text-success">
        {justAdded ? "Added to your cart." : ""}
      </p>
    </div>
  );
}
