import { Suspense } from "react";
import Link from "next/link";
import { listAdminProducts } from "@/lib/admin-products";
import { requireAdminPage } from "@/lib/auth";
import { formatBdt } from "@/lib/money";

export const metadata = { title: "Products" };

export default function AdminProductsPage({
  searchParams,
}: PageProps<"/admin/products">) {
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-display font-light leading-tight">
          Products
        </h1>
        <Link
          href="/admin/products/new"
          className="bg-ink px-6 py-3 text-sm uppercase tracking-[0.12em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
        >
          New product
        </Link>
      </div>

      <Suspense fallback={<p className="mt-8 text-sm text-ink-faint">Loading…</p>}>
        <ProductList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductList({
  searchParams,
}: Pick<PageProps<"/admin/products">, "searchParams">) {
  await requireAdminPage();

  const params = await searchParams;
  const query = single(params.q);
  const lowStockOnly = single(params.lowStock) === "1";

  const products = await listAdminProducts({ query, lowStockOnly });

  return (
    <>
      <form method="get" className="mt-8 flex flex-wrap items-end gap-3">
        <div className="min-w-[16rem] flex-1">
          <label htmlFor="q" className="block text-xs uppercase tracking-[0.12em] text-ink-faint">
            Search
          </label>
          <input
            id="q"
            name="q"
            defaultValue={query ?? ""}
            placeholder="Name, slug or brand"
            className="mt-1.5 h-11 w-full border border-hairline bg-ivory px-3 text-sm placeholder:text-ink-faint focus:border-clay focus:outline-none"
          />
        </div>

        <label className="flex h-11 items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="lowStock"
            value="1"
            defaultChecked={lowStockOnly}
            className="h-4 w-4 accent-[#1c1917]"
          />
          Low stock only
        </label>

        <button
          type="submit"
          className="h-11 bg-ink px-6 text-sm uppercase tracking-[0.12em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
        >
          Filter
        </button>
      </form>

      <p className="mt-6 text-sm text-ink-faint">
        {products.length} product{products.length === 1 ? "" : "s"}
      </p>

      {products.length === 0 ? (
        <p className="mt-4 border border-dashed border-hairline px-6 py-16 text-center text-sm text-ink-soft">
          Nothing matches this view.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto border border-hairline">
          <table className="w-full min-w-[48rem] border-collapse text-sm">
            <caption className="sr-only">Products</caption>
            <thead>
              <tr className="border-b border-hairline bg-cream text-left">
                <Th>Product</Th>
                <Th>Category</Th>
                <Th className="text-right">Price</Th>
                <Th className="text-right">Stock</Th>
                <Th>Visibility</Th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr
                  key={product.id}
                  className="border-b border-hairline last:border-0 hover:bg-cream"
                >
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/products/${product.id}`}
                      className="underline decoration-clay/40 underline-offset-4 hover:text-clay-deep"
                    >
                      {product.name}
                    </Link>
                    <span className="block text-xs text-ink-faint">{product.slug}</span>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{product.category}</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {formatBdt(product.priceMinor)}
                  </td>
                  <td
                    className={`px-4 py-3 text-right tabular-nums ${
                      product.isLowStock ? "text-clay-deep" : ""
                    }`}
                  >
                    {product.stock}
                    {product.isLowStock ? (
                      <span className="ml-1 text-xs">low</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <span className={product.isActive ? "" : "text-ink-faint"}>
                      {product.isActive ? "Visible" : "Hidden"}
                    </span>
                    {product.isFeatured ? (
                      <span className="block text-xs text-ink-faint">featured</span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Th({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={`px-4 py-3 text-xs font-medium uppercase tracking-[0.12em] text-ink-faint ${className}`}
    >
      {children}
    </th>
  );
}

function single(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
