import type { Metadata } from "next";
import { CartContents } from "@/components/cart/CartContents";

export const metadata: Metadata = {
  title: "Your cart",
  robots: { index: false, follow: false },
};

export default function CartPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-gutter py-section">
      <header className="mb-10">
        <p className="eyebrow">Bag</p>
        <h1 className="mt-3 font-display text-display font-light leading-tight">
          Your cart
        </h1>
      </header>

      <CartContents />
    </div>
  );
}
