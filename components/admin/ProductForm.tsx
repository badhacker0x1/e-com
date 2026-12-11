"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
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

  // The image list is controlled so uploads can append to whatever is already
  // there, while still letting a path be typed or pasted by hand.
  const [images, setImages] = useState(initial.images);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const imagePaths = images
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  async function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const chosen = Array.from(event.target.files ?? []);
    if (chosen.length === 0) return;

    setIsUploading(true);
    setUploadError(null);

    const uploaded: string[] = [];

    try {
      // Sequential rather than parallel: a handful of phone photos at once
      // would otherwise compete for bandwidth and make every one slower.
      for (const file of chosen) {
        const body = new FormData();
        body.append("file", file);

        const response = await fetch("/api/admin/uploads", {
          method: "POST",
          body,
        });
        const result = (await response.json()) as ApiResult<{ path: string }>;

        if (!result.ok) {
          throw new Error(`${file.name}: ${result.error}`);
        }

        uploaded.push(result.data.path);
      }
    } catch (cause) {
      setUploadError(
        cause instanceof Error ? cause.message : "That upload failed.",
      );
    } finally {
      if (uploaded.length > 0) {
        setImages([...imagePaths, ...uploaded].join("\n"));
      }
      setIsUploading(false);
      // Clear the input so the same file can be picked again after a failure.
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function removeImage(path: string) {
    setImages(imagePaths.filter((candidate) => candidate !== path).join("\n"));
  }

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
        <span className="block text-sm text-ink-soft">Images</span>

        {imagePaths.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-3">
            {imagePaths.map((path) => (
              <li key={path} className="group relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={path}
                  alt=""
                  className="h-20 w-20 border border-hairline bg-cream object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeImage(path)}
                  className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full border border-hairline bg-ivory text-xs text-ink-soft transition-colors hover:bg-ink hover:text-ivory"
                >
                  <span aria-hidden="true">×</span>
                  <span className="sr-only">Remove {path}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label className="cursor-pointer border border-ink px-4 py-2.5 text-xs uppercase tracking-[0.14em] transition-colors hover:bg-ink hover:text-ivory">
            {isUploading ? "Uploading…" : "Upload images"}
            <input
              ref={fileInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={isUploading}
              onChange={handleUpload}
              className="sr-only"
            />
          </label>
          <span className="text-xs text-ink-faint">
            JPEG, PNG or WebP, up to 5 MB each.
          </span>
        </div>

        {uploadError ? (
          <p role="alert" className="mt-2 text-xs text-red-700">
            {uploadError}
          </p>
        ) : null}

        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-ink-faint">
            Edit paths by hand
          </summary>
          <textarea
            id="images"
            name="images"
            rows={3}
            value={images}
            onChange={(event) => setImages(event.target.value)}
            placeholder="/products/serum.jpg"
            className="mt-2 w-full border border-hairline bg-ivory px-3 py-3 text-sm placeholder:text-ink-faint focus:border-clay focus:outline-none"
          />
          <p className="mt-1.5 text-xs text-ink-faint">
            One per line. The first image is the one shown in listings.
          </p>
        </details>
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
