"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { ApiResult } from "@/lib/api";
import type { CreatedOrder } from "@/lib/orders";
import { DISTRICTS } from "@/lib/districts";
import {
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  PREPAID_METHODS,
  type PaymentMethod,
} from "@/lib/constants";
import { BRAND } from "@/lib/brand";
import { formatBdt, shippingForOrder } from "@/lib/money";
import { useCart, lineKey } from "@/components/cart/use-cart";
import { OrderConfirmation } from "./OrderConfirmation";

type FieldErrors = Record<string, string[]>;

const PAYMENT_HELP: Record<PaymentMethod, string> = {
  cod: "Pay the rider in cash when your order arrives.",
  bkash: `Send the total to ${BRAND.supportPhone} on bKash, then enter the transaction ID below.`,
  nagad: `Send the total to ${BRAND.supportPhone} on Nagad, then enter the transaction ID below.`,
};

export function CheckoutForm() {
  const { lines, subtotalMinor, isReady, clear } = useCart();

  const [district, setDistrict] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [placedOrder, setPlacedOrder] = useState<CreatedOrder | null>(null);

  // Display only — lib/pricing.ts recomputes shipping and totals server-side.
  const shippingMinor = district ? shippingForOrder(district, subtotalMinor) : null;
  const totalMinor = subtotalMinor + (shippingMinor ?? 0);
  const needsPaymentRef = PREPAID_METHODS.includes(paymentMethod);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const formData = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setFormError(null);
    setFieldErrors({});

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: formData.get("customerName"),
          phone: formData.get("phone"),
          email: formData.get("email") || undefined,
          address: formData.get("address"),
          district: formData.get("district"),
          note: formData.get("note") || undefined,
          paymentMethod,
          paymentRef: formData.get("paymentRef") || undefined,
          lines: lines.map((line) => ({
            productId: line.productId,
            variantId: line.variantId,
            quantity: line.quantity,
          })),
        }),
      });

      const result: ApiResult<CreatedOrder> = await response.json();

      if (!result.ok) {
        setFormError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      // Order is on the server now; the local cart has served its purpose.
      clear();
      setPlacedOrder(result.data);
    } catch {
      setFormError(
        "We could not reach the server. Check your connection and try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (placedOrder) return <OrderConfirmation order={placedOrder} />;

  if (!isReady) {
    return <p className="py-20 text-center text-ink-faint">Loading your cart…</p>;
  }

  if (lines.length === 0) {
    return (
      <div className="border border-dashed border-hairline px-6 py-24 text-center">
        <p className="font-display text-3xl">Your cart is empty</p>
        <p className="mt-3 text-sm text-ink-soft">
          Add something before checking out.
        </p>
        <Link
          href="/shop"
          className="mt-8 inline-block bg-ink px-8 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
        >
          Shop all
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-16"
    >
      <div>
        {formError ? (
          <p
            role="alert"
            className="mb-8 border-l-2 border-danger bg-cream px-4 py-3 text-sm"
          >
            {formError}
          </p>
        ) : null}

        <fieldset className="border-t border-hairline pt-6">
          <legend className="eyebrow">Contact</legend>

          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <Field
              label="Full name"
              name="customerName"
              autoComplete="name"
              required
              errors={fieldErrors.customerName}
            />
            <Field
              label="Mobile number"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="01712345678"
              required
              errors={fieldErrors.phone}
            />
          </div>

          <div className="mt-5">
            <Field
              label="Email (optional)"
              name="email"
              type="email"
              autoComplete="email"
              errors={fieldErrors.email}
            />
          </div>
        </fieldset>

        <fieldset className="mt-10 border-t border-hairline pt-6">
          <legend className="eyebrow">Delivery</legend>

          <div className="mt-4">
            <label htmlFor="district" className="block text-sm text-ink-soft">
              District <span aria-hidden="true">*</span>
            </label>
            <select
              id="district"
              name="district"
              required
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
              aria-invalid={Boolean(fieldErrors.district)}
              aria-describedby={fieldErrors.district ? "district-error" : undefined}
              className="mt-1.5 h-12 w-full border border-hairline bg-ivory px-3 text-sm focus:border-clay focus:outline-none"
            >
              <option value="">Choose your district</option>
              {DISTRICTS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
            {fieldErrors.district ? (
              <p id="district-error" role="alert" className="mt-1.5 text-xs text-danger">
                {fieldErrors.district.join(" ")}
              </p>
            ) : null}
          </div>

          <div className="mt-5">
            <Field
              label="Full address"
              name="address"
              as="textarea"
              autoComplete="street-address"
              placeholder="House, road, area, nearest landmark"
              required
              errors={fieldErrors.address}
            />
          </div>

          <div className="mt-5">
            <Field
              label="Delivery note (optional)"
              name="note"
              as="textarea"
              placeholder="Anything the rider should know"
              errors={fieldErrors.note}
            />
          </div>
        </fieldset>

        <fieldset className="mt-10 border-t border-hairline pt-6">
          <legend className="eyebrow">Payment</legend>

          <div className="mt-4 space-y-3">
            {PAYMENT_METHODS.map((method) => (
              <label
                key={method}
                className={`flex cursor-pointer gap-3 border p-4 transition-colors duration-[160ms] ${
                  paymentMethod === method
                    ? "border-ink bg-cream"
                    : "border-hairline hover:border-clay"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value={method}
                  checked={paymentMethod === method}
                  onChange={() => setPaymentMethod(method)}
                  className="mt-1 accent-[#1c1917]"
                />
                <span>
                  <span className="block text-sm font-medium">
                    {PAYMENT_METHOD_LABELS[method]}
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-ink-soft">
                    {PAYMENT_HELP[method]}
                  </span>
                </span>
              </label>
            ))}
          </div>

          {needsPaymentRef ? (
            <div className="mt-5">
              <Field
                label="Transaction ID"
                name="paymentRef"
                placeholder="e.g. 9F3KD72LMP"
                required
                errors={fieldErrors.paymentRef}
              />
            </div>
          ) : null}
        </fieldset>
      </div>

      <aside aria-labelledby="order-summary" className="lg:sticky lg:top-32 lg:self-start">
        <div className="bg-cream p-6">
          <h2 id="order-summary" className="font-display text-title">
            Your order
          </h2>

          <ul className="mt-5 space-y-4">
            {lines.map((line) => (
              <li key={lineKey(line)} className="flex gap-3">
                <div className="relative h-16 w-14 shrink-0 overflow-hidden bg-sand">
                  <Image
                    src={line.image}
                    alt=""
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
                <div className="flex-1 text-sm">
                  <p className="leading-snug">{line.name}</p>
                  {line.variantName ? (
                    <p className="text-xs text-ink-faint">{line.variantName}</p>
                  ) : null}
                  <p className="text-xs text-ink-faint">Qty {line.quantity}</p>
                </div>
                <p className="text-sm tabular-nums">
                  {formatBdt(line.priceMinor * line.quantity)}
                </p>
              </li>
            ))}
          </ul>

          <dl className="mt-6 space-y-2 border-t border-hairline pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-soft">Subtotal</dt>
              <dd className="tabular-nums">{formatBdt(subtotalMinor)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-soft">Delivery</dt>
              <dd className="tabular-nums">
                {shippingMinor === null
                  ? "Choose a district"
                  : shippingMinor === 0
                    ? "Free"
                    : formatBdt(shippingMinor)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-hairline pt-2 text-base font-medium">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatBdt(totalMinor)}</dd>
            </div>
          </dl>

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-6 w-full bg-ink px-6 py-4 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep disabled:cursor-not-allowed disabled:bg-stone disabled:text-ink-faint"
          >
            {isSubmitting ? "Placing order…" : "Place order"}
          </button>

          <p className="mt-3 text-center text-xs leading-relaxed text-ink-faint">
            The final total is confirmed on our server when you place the order.
          </p>
        </div>
      </aside>
    </form>
  );
}

/* -------------------------------------------------------------------------- */

type FieldProps = {
  label: string;
  name: string;
  type?: string;
  as?: "input" | "textarea";
  placeholder?: string;
  autoComplete?: string;
  inputMode?: "tel" | "text" | "email";
  required?: boolean;
  errors?: string[];
};

function Field({
  label,
  name,
  type = "text",
  as = "input",
  placeholder,
  autoComplete,
  inputMode,
  required = false,
  errors,
}: FieldProps) {
  const errorId = `${name}-error`;
  const hasError = Boolean(errors?.length);

  const sharedProps = {
    id: name,
    name,
    placeholder,
    autoComplete,
    "aria-invalid": hasError,
    "aria-describedby": hasError ? errorId : undefined,
    className:
      "mt-1.5 w-full border bg-ivory px-3 py-3 text-sm placeholder:text-ink-faint focus:outline-none " +
      (hasError ? "border-danger" : "border-hairline focus:border-clay"),
  };

  return (
    <div>
      <label htmlFor={name} className="block text-sm text-ink-soft">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>

      {as === "textarea" ? (
        <textarea {...sharedProps} rows={3} required={required} />
      ) : (
        <input {...sharedProps} type={type} inputMode={inputMode} required={required} />
      )}

      {hasError ? (
        <p id={errorId} role="alert" className="mt-1.5 text-xs text-danger">
          {errors?.join(" ")}
        </p>
      ) : null}
    </div>
  );
}
