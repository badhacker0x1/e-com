import Image from "next/image";
import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { getCategorySummaries, getFeaturedProducts } from "@/lib/catalog";
import { formatBdt, FREE_SHIPPING_THRESHOLD_MINOR } from "@/lib/money";
import { ProductCard } from "@/components/catalog/ProductCard";

const PROMISES = [
  { title: "Fragrance-free", body: "No added perfume in any skincare formula." },
  { title: "Derm-tested", body: "Every launch patch-tested before it ships." },
  {
    title: "Free delivery",
    body: `On orders over ${formatBdt(FREE_SHIPPING_THRESHOLD_MINOR)}.`,
  },
  { title: "Cash on delivery", body: "Pay when it reaches your door." },
] as const;

export default async function HomePage() {
  const [featured, categories] = await Promise.all([
    getFeaturedProducts(6),
    getCategorySummaries(),
  ]);

  const stockedCategories = categories.filter((entry) => entry.productCount > 0);

  return (
    <>
      {/* ------------------------------------------------------------------ */}
      {/* Hero — type-led and asymmetric rather than a centred stock banner. */}
      {/* ------------------------------------------------------------------ */}
      <section aria-labelledby="hero-heading" className="grain border-b border-hairline bg-cream">
        <div className="mx-auto grid max-w-[1400px] items-end gap-10 px-gutter pb-section pt-16 lg:grid-cols-[1.25fr_0.75fr] lg:gap-16">
          <div>
            <p className="eyebrow">{BRAND.tagline}</p>
            <h1
              id="hero-heading"
              className="mt-5 max-w-[20ch] font-display text-hero font-light leading-[0.92] tracking-[-0.01em]"
            >
              Water is the
              <br />
              <em className="not-italic text-clay-deep">active</em> ingredient.
            </h1>

            <p className="mt-7 max-w-[46ch] text-base leading-relaxed text-ink-soft">
              {BRAND.description}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Link
                href="/shop"
                className="group inline-flex items-center gap-3 bg-ink px-7 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
              >
                Shop all
                <span
                  aria-hidden="true"
                  className="transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-x-1"
                >
                  &rarr;
                </span>
              </Link>

              <Link
                href="/shop/skin-care"
                className="text-sm underline decoration-clay/50 underline-offset-[6px] transition-colors duration-[160ms] hover:text-clay-deep"
              >
                Start with skincare
              </Link>
            </div>
          </div>

          {/* Deliberately overlapping stack, for depth without stock imagery. */}
          <div className="relative hidden h-[460px] lg:block">
            <div className="absolute right-0 top-0 h-[340px] w-[72%] overflow-hidden bg-sand">
              <Image
                src="/products/placeholder.svg"
                alt=""
                fill
                priority
                sizes="30vw"
                className="object-cover"
              />
            </div>
            <div className="absolute bottom-0 left-0 h-[230px] w-[56%] overflow-hidden border-[6px] border-cream bg-stone">
              <Image
                src="/products/placeholder.svg"
                alt=""
                fill
                sizes="22vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Promises                                                           */}
      {/* ------------------------------------------------------------------ */}
      <section aria-label="Why shop with us" className="border-b border-hairline">
        <ul className="mx-auto grid max-w-[1400px] gap-x-8 gap-y-7 px-gutter py-10 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((promise) => (
            <li key={promise.title}>
              <h3 className="font-display text-lg">{promise.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{promise.body}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Featured                                                           */}
      {/* ------------------------------------------------------------------ */}
      {featured.length > 0 ? (
        <section aria-labelledby="featured-heading" className="mx-auto max-w-[1400px] px-gutter py-section">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Chosen by us</p>
              <h2 id="featured-heading" className="mt-3 font-display text-display font-light leading-tight">
                The shortlist
              </h2>
            </div>
            <Link
              href="/shop"
              className="text-sm underline decoration-clay/50 underline-offset-[6px] transition-colors duration-[160ms] hover:text-clay-deep"
            >
              View all products
            </Link>
          </div>

          <ul className="mt-12 grid grid-cols-2 gap-x-6 gap-y-12 lg:grid-cols-3">
            {featured.map((product, index) => (
              <li key={product.id}>
                <ProductCard product={product} isPriority={index < 3} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* ------------------------------------------------------------------ */}
      {/* Categories — bento-ish, first tile intentionally larger.           */}
      {/* ------------------------------------------------------------------ */}
      <section aria-labelledby="categories-heading" className="rule-top">
        <div className="mx-auto max-w-[1400px] px-gutter py-section">
          <p className="eyebrow">Browse</p>
          <h2 id="categories-heading" className="mt-3 font-display text-display font-light leading-tight">
            Every shelf
          </h2>

          <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {stockedCategories.map((entry, index) => (
              <li
                key={entry.slug}
                className={index === 0 ? "sm:col-span-2 lg:col-span-1 lg:row-span-2" : ""}
              >
                <Link
                  href={`/shop/${entry.slug}`}
                  className="group relative flex h-full min-h-[200px] flex-col justify-end overflow-hidden bg-cream p-6 transition-colors duration-300 hover:bg-sand"
                >
                  <Image
                    src={entry.previewImage}
                    alt=""
                    fill
                    sizes="(min-width: 1024px) 33vw, 50vw"
                    className="object-cover opacity-55 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
                  />
                  <div className="relative">
                    <h3 className="font-display text-2xl">{entry.category}</h3>
                    <p className="mt-1 text-xs uppercase tracking-[0.14em] text-ink-soft">
                      {entry.productCount}{" "}
                      {entry.productCount === 1 ? "product" : "products"}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
