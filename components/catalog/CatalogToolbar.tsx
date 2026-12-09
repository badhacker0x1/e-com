"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { SORT_OPTIONS } from "@/lib/constants";

type CatalogToolbarProps = {
  /** Base path to push to, e.g. "/shop" or "/shop/skin-care". */
  basePath: string;
  resultCount: number;
};

/**
 * Sort and search live in the URL so a filtered view can be shared, linked and
 * restored by the back button rather than being trapped in component state.
 */
export function CatalogToolbar({ basePath, resultCount }: CatalogToolbarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const activeSort = searchParams.get("sort") ?? "featured";
  const activeQuery = searchParams.get("q") ?? "";

  function pushParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());

    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "") {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }

    const queryString = next.toString();
    router.push(queryString ? `${basePath}?${queryString}` : basePath);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-y border-hairline py-4">
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          const field = new FormData(event.currentTarget).get("q");
          pushParams({ q: typeof field === "string" ? field.trim() : null });
        }}
        className="flex items-center gap-2"
      >
        <label htmlFor="catalog-search" className="sr-only">
          Search products
        </label>
        {/* Uncontrolled, and keyed on the URL value so back/forward resets it
            without syncing state inside an effect. */}
        <input
          key={activeQuery}
          id="catalog-search"
          name="q"
          type="search"
          defaultValue={activeQuery}
          placeholder="Search products"
          className="h-11 w-48 border border-hairline bg-ivory px-3 text-sm placeholder:text-ink-faint focus:border-clay focus:outline-none sm:w-60"
        />
        <button
          type="submit"
          className="h-11 px-4 text-sm uppercase tracking-[0.12em] text-ink-soft transition-colors duration-[160ms] hover:text-clay-deep"
        >
          Search
        </button>
      </form>

      <div className="flex items-center gap-4">
        <p aria-live="polite" className="text-sm text-ink-faint tabular-nums">
          {resultCount} {resultCount === 1 ? "product" : "products"}
        </p>

        <label htmlFor="catalog-sort" className="sr-only">
          Sort products
        </label>
        <select
          id="catalog-sort"
          value={activeSort}
          onChange={(event) => pushParams({ sort: event.target.value })}
          className="h-11 border border-hairline bg-ivory px-3 text-sm focus:border-clay focus:outline-none"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
