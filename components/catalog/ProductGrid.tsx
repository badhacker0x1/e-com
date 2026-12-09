import Link from "next/link";
import type { ProductCardView } from "@/lib/catalog";
import { ProductCard } from "./ProductCard";

type ProductGridProps = {
  products: ProductCardView[];
  /** Shown when the list is empty, so the state is never a blank page. */
  emptyMessage?: string;
};

export function ProductGrid({
  products,
  emptyMessage = "Nothing matched that search.",
}: ProductGridProps) {
  if (products.length === 0) {
    return (
      <div className="border border-dashed border-hairline px-6 py-20 text-center">
        <p className="font-display text-2xl">{emptyMessage}</p>
        <p className="mt-3 text-sm text-ink-soft">
          Try a different term, or browse the full catalogue.
        </p>
        <Link
          href="/shop"
          className="mt-6 inline-block text-sm underline decoration-clay/50 underline-offset-[6px] hover:text-clay-deep"
        >
          Shop all products
        </Link>
      </div>
    );
  }

  return (
    <ul className="grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
      {products.map((product, index) => (
        <li key={product.id}>
          <ProductCard product={product} isPriority={index < 4} />
        </li>
      ))}
    </ul>
  );
}
