import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminProduct } from "@/lib/admin-products";
import { requireAdminPage } from "@/lib/auth";
import { minorToTaka } from "@/lib/money";
import { ProductForm } from "@/components/admin/ProductForm";

export const metadata = { title: "Edit product" };

export default function EditProductPage({
  params,
}: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-ink-faint">Loading…</p>}>
      <EditProduct params={params} />
    </Suspense>
  );
}

async function EditProduct({
  params,
}: Pick<PageProps<"/admin/products/[id]">, "params">) {
  await requireAdminPage();

  const { id } = await params;
  const product = await getAdminProduct(id);

  if (!product) notFound();

  return (
    <div>
      <Link
        href="/admin/products"
        className="text-sm underline decoration-clay/50 underline-offset-4 hover:text-clay-deep"
      >
        ← All products
      </Link>

      <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-display text-display font-light leading-tight">
          {product.name}
        </h1>
        <Link
          href={`/product/${product.slug}`}
          className="text-sm underline decoration-clay/50 underline-offset-4 hover:text-clay-deep"
        >
          View in shop ↗
        </Link>
      </div>

      <ProductForm
        initial={{
          id: product.id,
          name: product.name,
          slug: product.slug,
          brand: product.brand ?? "",
          category: product.category,
          subcategory: product.subcategory ?? "",
          description: product.description ?? "",
          priceTaka: String(minorToTaka(product.priceMinor)),
          compareAtTaka: product.compareAtMinor
            ? String(minorToTaka(product.compareAtMinor))
            : "",
          stock: String(product.stock),
          images: product.images.join("\n"),
          isActive: product.isActive,
          isFeatured: product.isFeatured,
        }}
      />
    </div>
  );
}
