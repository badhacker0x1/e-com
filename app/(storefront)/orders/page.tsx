import type { Metadata } from "next";
import { OrderLookup } from "@/components/orders/OrderLookup";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the status of an order with your order number and phone.",
  robots: { index: false, follow: false },
};

export default function OrdersPage() {
  return (
    <div className="mx-auto max-w-[1400px] px-gutter py-section">
      <header className="mb-10 text-center">
        <p className="eyebrow">Orders</p>
        <h1 className="mt-3 font-display text-display font-light leading-tight">
          Track your order
        </h1>
      </header>

      <OrderLookup />
    </div>
  );
}
