import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogResults } from "@/components/catalog/CatalogResults";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import {
  CATEGORIES,
  categoryFromSlug,
  categoryToSlug,
  type Category,
} from "@/lib/constants";

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category: categoryToSlug(category) }));
}

export async function generateMetadata({
  params,
}: PageProps<"/shop/[category]">): Promise<Metadata> {
  const { category: slug } = await params;
  const category = categoryFromSlug(slug);

  if (!category) return { title: "Not found" };

  return {
    title: category,
    description: `Shop ${category.toLowerCase()} — fragrance-free, derm-tested, delivered across Bangladesh.`,
  };
}

/**
 * The category slug is validated here, in the shell, so an unknown category
 * returns a real 404 rather than a 200 carrying "not found" content. Streaming
 * sends the status before a Suspense boundary resolves, so a notFound() raised
 * inside one arrives too late to set it.
 *
 * This costs no database work — categoryFromSlug is a pure lookup over a fixed
 * list — and every real category is prerendered. What still streams is the
 * part that genuinely varies: the sorted, filtered product list, which depends
 * on searchParams.
 */
export const instant = false;

export default async function CategoryPage({
  params,
  searchParams,
}: PageProps<"/shop/[category]">) {
  const { category: slug } = await params;
  const category = categoryFromSlug(slug);

  if (!category) notFound();

  return (
    <div className="mx-auto max-w-[1400px] px-gutter py-section">
      <Suspense fallback={<CategoryFallback />}>
        <CategoryContent category={category} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

type CategoryContentProps = {
  category: Category;
  searchParams: PageProps<"/shop/[category]">["searchParams"];
};

async function CategoryContent({
  category,
  searchParams,
}: CategoryContentProps) {
  return (
    <>
      <header className="mb-10">
        <p className="eyebrow">Category</p>
        <h1 className="mt-3 font-display text-display font-light leading-tight">
          {category}
        </h1>
      </header>

      <CatalogResults
        searchParams={searchParams}
        basePath={`/shop/${categoryToSlug(category)}`}
        category={category}
      />
    </>
  );
}

function CategoryFallback() {
  return (
    <>
      <header className="mb-10">
        <p className="eyebrow">Category</p>
        <div className="mt-3 h-[1.1em] w-64 max-w-full animate-pulse bg-sand" />
      </header>
      <CatalogSkeleton />
    </>
  );
}
