import { listProducts } from "@/lib/catalog";
import { isSortOption, type Category, type SortOption } from "@/lib/constants";
import { CatalogToolbar } from "./CatalogToolbar";
import { ProductGrid } from "./ProductGrid";

type SearchParams = Record<string, string | string[] | undefined>;

type CatalogResultsProps = {
  /**
   * Passed as a promise, not awaited by the parent page, so the page keeps a
   * static shell and only this subtree renders at request time.
   */
  searchParams: Promise<SearchParams>;
  basePath: string;
  category?: Category | null;
};

function firstValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export async function CatalogResults({
  searchParams,
  basePath,
  category = null,
}: CatalogResultsProps) {
  const resolved = await searchParams;

  const rawSort = firstValue(resolved.sort);
  const sort: SortOption = rawSort && isSortOption(rawSort) ? rawSort : "featured";
  const query = firstValue(resolved.q);

  // searchParams were read above, outside the cached scope, and are handed in
  // as arguments — which become part of this query's cache key.
  const products = await listProducts({ category, sort, query });

  return (
    <>
      <CatalogToolbar basePath={basePath} resultCount={products.length} />
      <div className="mt-12">
        <ProductGrid
          products={products}
          emptyMessage={
            query ? `Nothing matched “${query}”.` : "No products here yet."
          }
        />
      </div>
    </>
  );
}
