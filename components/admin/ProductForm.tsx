"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { ApiResult } from "@/lib/api";
import { CATEGORIES } from "@/lib/constants";

export type ProductFormValues = {
  id?: string;
  name: string;
  slug: string;
  brand: string;
  category: string;
  subcategory: string;
  description: string;
  priceTaka: string;
  compareAtTaka: string;
  stock: string;
  images: string;
  isActive: boolean;
  isFeatured: boolean;
};

export function ProductForm({ initial }: { initial: ProductFormValues }) {
  const router = useRouter();
  const isEdit = Boolean(initial.id);

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [saved, setSaved] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const data = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setError(null);
    setFieldErrors({});
    setSaved(false);

    const payload = {
      name: data.get("name"),
      slug: data.get("slug"),
      brand: data.get("brand") || undefined,
      category: data.get("category"),
      subcategory: data.get("subcategory") || undefined,
      description: data.get("description") || undefined,
      priceTaka: data.get("priceTaka"),
      compareAtTaka: data.get("compareAtTaka") || undefined,
      stock: data.get("stock"),
      images: data.get("images") || undefined,
      isActive: data.get("isActive") === "on",
      isFeatured: data.get("isFeatured") === "on",
    };

    try {
      const response = await fetch(
        isEdit ? `/api/admin/products/${initial.id}` : "/api/admin/products",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      const result: ApiResult<{ id?: string; updated?: boolean }> =
        await response.json();

      if (!result.ok) {
        setError(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      setSaved(true);
      router.refresh();

      if (!isEdit && result.data.id) {
        router.push(`/admin/products/${result.data.id}`);
      }
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mt-8 max-w-3xl">
      {error ? (
        <p role="alert" className="mb-6 border-l-2 border-danger bg-cream px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}

      {saved ? (
        <p role="status" className="mb-6 border-l-2 border-success bg-cream px-4 py-3 text-sm">
          Saved. The storefront will pick this up on the next visit.
        </p>
      ) : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field name="name" label="Name" defaultValue={initial.name} required errors={fieldErrors.name} />
        <Field
          name="slug"
          label="URL slug"
          defaultValue={initial.slug}
          required
          hint="lowercase-with-hyphens"
          errors={fieldErrors.slug}
        />
        <Field name="brand" label="Brand" defaultValue={initial.brand} errors={fieldErrors.brand} />

        <div>
          <label htmlFor="category" className="block text-sm text-ink-soft">
            Category <span aria-hidden="true">*</span>
          </label>
          <select
            id="category"
            name="category"
            defaultValue={initial.category}
            className="mt-1.5 h-12 w-full border border-hairline bg-ivory px-3 text-sm focus:border-clay focus:outline-none"
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        <Field
          name="subcategory"
          label="Subcategory"
          defaultValue={initial.subcategory}
          errors={fieldErrors.subcategory}
        />
        <Field
          name="priceTaka"
          label="Price (৳)"
          type="number"
          step="0.01"
          defaultValue={initial.priceTaka}
          required
          errors={fieldErrors.priceTaka}
        />
        <Field
          name="compareAtTaka"
          label="Compare-at price (৳)"
          type="number"
          step="0.01"
          defaultValue={initial.compareAtTaka}
          hint="Shown struck through. Leave blank for no discount."
          errors={fieldErrors.compareAtTaka}
        />
        <Field
          name="stock"
          label="Stock"
          type="number"
          step="1"
          defaultValue={initial.stock}
          required
          errors={fieldErrors.stock}
        />
      </div>

      <div className="mt-5">
        <label htmlFor="description" className="block text-sm text-ink-soft">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={5}
          defaultValue={initial.description}
          className="mt-1.5 w-full border border-hairline bg-ivory px-3 py-3 text-sm focus:border-clay focus:outline-none"
        />
      </div>

      <div className="mt-5">
        <label htmlFor="images" className="block text-sm text-ink-soft">
          Image paths
        </label>
        <textarea
          id="images"
          name="images"
          rows={3}
          defaultValue={initial.images}
          placeholder="/products/serum.jpg"
          className="mt-1.5 w-full border border-hairline bg-ivory px-3 py-3 text-sm placeholder:text-ink-faint focus:border-clay focus:outline-none"
        />
        <p className="mt-1.5 text-xs text-ink-faint">
          One per line. Put files in <code>public/products/</code> and reference
          them as <code>/products/name.jpg</code>. Direct upload is not wired up
          yet — it needs the hosting decision first.
        </p>
      </div>

      <fieldset className="mt-6 space-y-3">
        <legend className="sr-only">Visibility</legend>
        <Toggle
          name="isActive"
          label="Visible in the shop"
          defaultChecked={initial.isActive}
        />
        <Toggle
          name="isFeatured"
          label="Feature on the home page"
          defaultChecked={initial.isFeatured}
        />
      </fieldset>

      <button
        type="submit"
        disabled={isSubmitting}
        className="mt-8 bg-ink px-8 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep disabled:bg-stone disabled:text-ink-faint"
      >
        {isSubmitting ? "Saving…" : isEdit ? "Save changes" : "Create product"}
      </button>
    </form>
  );
}

/* -------------------------------------------------------------------------- */

function Field({
  name,
  label,
  defaultValue,
  type = "text",
  step,
  required = false,
  hint,
  errors,
}: {
  name: string;
  label: string;
  defaultValue: string;
  type?: string;
  step?: string;
  required?: boolean;
  hint?: string;
  errors?: string[];
}) {
  const hasError = Boolean(errors?.length);

  return (
    <div>
      <label htmlFor={name} className="block text-sm text-ink-soft">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <input
        id={name}
        name={name}
        type={type}
        step={step}
        defaultValue={defaultValue}
        aria-invalid={hasError}
        aria-describedby={hasError ? `${name}-error` : hint ? `${name}-hint` : undefined}
        className={`mt-1.5 h-12 w-full border bg-ivory px-3 text-sm focus:outline-none ${
          hasError ? "border-danger" : "border-hairline focus:border-clay"
        }`}
      />
      {hasError ? (
        <p id={`${name}-error`} role="alert" className="mt-1.5 text-xs text-danger">
          {errors?.join(" ")}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="mt-1.5 text-xs text-ink-faint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

function Toggle({
  name,
  label,
  defaultChecked,
}: {
  name: string;
  label: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-center gap-3 text-sm">
      <input
        type="checkbox"
        name={name}
        defaultChecked={defaultChecked}
        className="h-4 w-4 accent-[#1c1917]"
      />
      {label}
    </label>
  );
}
