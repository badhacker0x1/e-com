import { ProductForm } from "@/components/admin/ProductForm";
import { CATEGORIES } from "@/lib/constants";

export const metadata = { title: "New product" };

export default function NewProductPage() {
  return (
    <div>
      <h1 className="font-display text-display font-light leading-tight">
        New product
      </h1>

      <ProductForm
        initial={{
          name: "",
          slug: "",
          brand: "",
          category: CATEGORIES[0],
          subcategory: "",
          description: "",
          priceTaka: "",
          compareAtTaka: "",
          stock: "0",
          images: "",
          isActive: true,
          isFeatured: false,
        }}
      />
    </div>
  );
}
