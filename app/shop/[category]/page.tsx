import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogResults } from "@/components/catalog/CatalogResults";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";
import { CATEGORIES, categoryFromSlug, categoryToSlug } from "@/lib/constants";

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
 * The shell must not read `params`: under Cache Components, touching URL data
 * outside a Suspense boundary makes the whole route wait on the server instead
 * of serving an instant prerendered shell. Everything that needs the category
 * — the heading included — streams in below.
 */
export default function CategoryPage({
  params,
  searchParams,
}: PageProps<"/shop/[category]">) {
  return (
    <div className="mx-auto max-w-[1400px] px-gutter py-section">
      <Suspense fallback={<CategoryFallback />}>
        <CategoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CategoryContent({
  params,
  searchParams,
}: PageProps<"/shop/[category]">) {
  const { category: slug } = await params;
  const category = categoryFromSlug(slug);

  if (!category) notFound();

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
        basePath={`/shop/${slug}`}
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
