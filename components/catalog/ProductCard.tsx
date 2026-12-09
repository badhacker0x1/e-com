import Image from "next/image";
import Link from "next/link";
import type { ProductCardView } from "@/lib/catalog";
import { Price } from "./Price";

type ProductCardProps = {
  product: ProductCardView;
  /** The first row of a grid gets priority loading for a better LCP. */
  isPriority?: boolean;
};

export function ProductCard({ product, isPriority = false }: ProductCardProps) {
  const hasShades = product.variantCount > 1;

  return (
    <article className="group relative">
      <Link href={`/product/${product.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-cream">
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            priority={isPriority}
            className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
          />

          {product.isSoldOut ? (
            <span className="absolute inset-x-0 bottom-0 bg-ink/85 py-2 text-center text-xs uppercase tracking-[0.18em] text-ivory">
              Sold out
            </span>
          ) : null}
        </div>

        <div className="pt-4">
          {product.brand ? (
            <p className="eyebrow">{product.brand}</p>
          ) : null}

          <h3 className="mt-1 font-display text-lg leading-snug text-ink decoration-clay/40 underline-offset-4 group-hover:underline">
            {product.name}
          </h3>

          <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Price priceMinor={product.priceMinor} compareAtMinor={product.compareAtMinor} />
            {hasShades ? (
              <span className="text-xs text-ink-faint">
                {product.variantCount} shades
              </span>
            ) : null}
          </div>
        </div>
      </Link>
    </article>
  );
}
