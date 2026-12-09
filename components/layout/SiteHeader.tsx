import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { getCategorySummaries } from "@/lib/catalog";
import { CartCount } from "@/components/cart/CartCount";
import { MobileNav } from "./MobileNav";

export async function SiteHeader() {
  const categories = await getCategorySummaries();

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-ivory/90 backdrop-blur-md">
      <p className="bg-noir py-2 text-center text-[0.6875rem] uppercase tracking-[0.18em] text-ivory/80">
        {BRAND.deliveryNote}
      </p>

      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-6 px-gutter py-4">
        <Link href="/" className="shrink-0">
          <span className="font-display text-2xl leading-none tracking-[0.02em] sm:text-[1.75rem]">
            {BRAND.name}
          </span>
          <span className="sr-only"> — home</span>
        </Link>

        <nav aria-label="Categories" className="hidden md:block">
          <ul className="flex items-center gap-7 text-sm">
            {categories
              .filter((entry) => entry.productCount > 0)
              .map((entry) => (
                <li key={entry.slug}>
                  <Link
                    href={`/shop/${entry.slug}`}
                    className="relative py-1 transition-colors duration-[160ms] hover:text-clay-deep after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-clay after:transition-transform after:duration-300 hover:after:scale-x-100"
                  >
                    {entry.category}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>

        <div className="flex items-center gap-4">
          <Link
            href="/shop"
            className="hidden text-sm transition-colors duration-[160ms] hover:text-clay-deep sm:inline"
          >
            Shop all
          </Link>
          <CartCount />
          <MobileNav categories={categories} />
        </div>
      </div>
    </header>
  );
}
