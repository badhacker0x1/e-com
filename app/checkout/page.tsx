import type { Metadata } from "next";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-gutter py-section">
      <header className="mb-10">
        <p className="eyebrow">Almost there</p>
        <h1 className="mt-3 font-display text-display font-light leading-tight">
          Checkout
        </h1>
      </header>

      <CheckoutForm />
    </div>
  );
}
