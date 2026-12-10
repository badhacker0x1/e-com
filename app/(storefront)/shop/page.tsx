import { Suspense } from "react";
import type { Metadata } from "next";
import { CatalogResults } from "@/components/catalog/CatalogResults";
import { CatalogSkeleton } from "@/components/catalog/CatalogSkeleton";

export const metadata: Metadata = {
  title: "Shop all",
  description:
    "The full catalogue — skincare, makeup, hair, body, nails, fragrance and tools.",
};

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="mx-auto max-w-[1400px] px-gutter py-section">
      <header className="mb-10">
        <p className="eyebrow">Catalogue</p>
        <h1 className="mt-3 font-display text-display font-light leading-tight">
          Shop all
        </h1>
      </header>

      <Suspense fallback={<CatalogSkeleton />}>
        <CatalogResults searchParams={searchParams} basePath="/shop" />
      </Suspense>
    </div>
  );
}
