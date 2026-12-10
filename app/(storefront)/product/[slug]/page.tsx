import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getProductBySlug,
  listProductSlugs,
  listProducts,
} from "@/lib/catalog";
import { categoryToSlug, type Category } from "@/lib/constants";
import { toScriptJson } from "@/lib/json";
import { formatBdt } from "@/lib/money";
import { AddToCart } from "@/components/cart/AddToCart";
import { Price } from "@/components/catalog/Price";
import { ProductCard } from "@/components/catalog/ProductCard";
import { ProductGallery } from "@/components/catalog/ProductGallery";

const RELATED_COUNT = 4;

export async function generateStaticParams() {
  const slugs = await listProductSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/product/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) return { title: "Product not found" };

  const description =
    product.description ?? `${product.name} — ${formatBdt(product.priceMinor)}`;

  return {
    title: product.name,
    description,
    openGraph: {
      title: product.name,
      description,
      images: product.image ? [{ url: product.image }] : undefined,
    },
  };
}

/**
 * The slug is resolved here, in the shell, rather than inside the Suspense
 * boundary — and that placement is the whole point.
 *
 * Streaming commits the HTTP status before the streamed segment runs, so a
 * notFound() raised further in would arrive after a 200 had already been sent:
 * an unknown product would render "not found" under a success status, which is
 * a soft 404. Search engines index those, and a mistyped or retired URL would
 * look alive. Looking the product up here means the status is still ours to
 * set.
 *
 * The cost is that this segment can no longer claim instant navigation, hence
 * `instant = false`. In practice there is almost nothing to lose: every real
 * product is in generateStaticParams and ships fully prerendered, so only
 * unknown slugs and products added since the last build reach the server at
 * all, and those have to be fetched either way.
 */
export const instant = false;

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);

  if (!product) notFound();

  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductDetail product={product} />
    </Suspense>
  );
}

function ProductSkeleton() {
  return (
    <div aria-hidden="true" className="mx-auto max-w-[1400px] animate-pulse px-gutter py-10">
      <div className="h-3 w-48 bg-cream" />
      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="aspect-[4/5] bg-cream" />
        <div className="lg:pt-6">
          <div className="h-3 w-24 bg-cream" />
          <div className="mt-4 h-10 w-3/4 bg-cream" />
          <div className="mt-6 h-6 w-32 bg-cream" />
          <div className="mt-8 h-20 w-full bg-cream" />
          <div className="mt-8 h-12 w-full bg-cream" />
        </div>
      </div>
    </div>
  );
}

type Product = NonNullable<Awaited<ReturnType<typeof getProductBySlug>>>;
type ProductDetailProps = { product: Product };

async function ProductDetail({ product }: ProductDetailProps) {
  const related = (
    await listProducts({ category: product.category as Category })
  )
    .filter((candidate) => candidate.id !== product.id)
    .slice(0, RELATED_COUNT);

  const galleryImages = product.images.length > 0 ? product.images : [product.image];

  // Product structured data, so listings can appear as rich results.
  const productSchema = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    category: product.category,
    offers: {
      "@type": "Offer",
      price: (product.priceMinor / 100).toFixed(2),
      priceCurrency: "BDT",
      availability: product.isSoldOut
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        // Serialised from our own database rows, not user input.
        dangerouslySetInnerHTML={{ __html: toScriptJson(productSchema) }}
      />

      <div className="mx-auto max-w-[1400px] px-gutter py-10">
        <nav aria-label="Breadcrumb" className="text-xs text-ink-faint">
          <ol className="flex flex-wrap items-center gap-2">
            <li>
              <Link href="/shop" className="hover:text-ink">
                Shop
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <Link
                href={`/shop/${categoryToSlug(product.category)}`}
                className="hover:text-ink"
              >
                {product.category}
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-ink-soft">
              {product.name}
            </li>
          </ol>
        </nav>

        <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-16">
          <ProductGallery images={galleryImages} productName={product.name} />

          <div className="lg:pt-6">
            {product.brand ? <p className="eyebrow">{product.brand}</p> : null}

            <h1 className="mt-3 font-display text-display font-light leading-[1.05]">
              {product.name}
            </h1>

            {product.subcategory ? (
              <p className="mt-3 text-sm text-ink-faint">{product.subcategory}</p>
            ) : null}

            <div className="mt-6">
              <Price
                priceMinor={product.priceMinor}
                compareAtMinor={product.compareAtMinor}
                size="lg"
              />
            </div>

            {product.description ? (
              <p className="mt-6 max-w-[52ch] leading-relaxed text-ink-soft">
                {product.description}
              </p>
            ) : null}

            <AddToCart product={product} />

            {product.specs.length > 0 ? (
              <div className="mt-12 rule-top pt-8">
                <h2 className="eyebrow">Details</h2>
                <dl className="mt-4 divide-y divide-hairline">
                  {product.specs.map(([label, value]) => (
                    <div key={label} className="flex gap-6 py-3 text-sm">
                      <dt className="w-36 shrink-0 text-ink-faint">{label}</dt>
                      <dd className="text-ink-soft">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        </div>

        {related.length > 0 ? (
          <section aria-labelledby="related-heading" className="mt-section rule-top pt-12">
            <h2 id="related-heading" className="font-display text-title">
              More in {product.category}
            </h2>
            <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-4">
              {related.map((candidate) => (
                <li key={candidate.id}>
                  <ProductCard product={candidate} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </>
  );
}
