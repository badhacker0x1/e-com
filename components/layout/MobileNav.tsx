"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import type { CategorySummary } from "@/lib/catalog";

type MobileNavProps = { categories: CategorySummary[] };

export function MobileNav({ categories }: MobileNavProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Close on Escape, and stop the page behind from scrolling while open.
  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-expanded={isOpen}
        aria-label="Open menu"
        className="inline-flex h-11 w-11 items-center justify-center md:hidden"
      >
        <span aria-hidden="true" className="relative block h-3 w-5">
          <span className="absolute inset-x-0 top-0 h-px bg-ink" />
          <span className="absolute inset-x-0 top-1/2 h-px bg-ink" />
          <span className="absolute inset-x-0 bottom-0 h-px bg-ink" />
        </span>
      </button>

      {/* Rendered through a portal to document.body. The site header sets
          backdrop-filter, which makes it the containing block for fixed
          descendants — without the portal the drawer is trapped inside the
          header's box instead of covering the viewport. */}
      {isOpen
        ? createPortal(
            <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-noir/40"
          />

          {/* h-full rather than relying on inset-y stretching, and
              overflow-y-auto so the list still scrolls on a short phone. */}
          <nav
            aria-label="Mobile categories"
            className="absolute inset-y-0 right-0 flex h-full w-[82%] max-w-sm flex-col overflow-y-auto bg-ivory px-6 py-5"
          >
            <div className="flex items-center justify-between">
              <span className="eyebrow">Browse</span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close menu"
                className="inline-flex h-11 w-11 items-center justify-center text-xl"
              >
                <span aria-hidden="true">&times;</span>
              </button>
            </div>

            <ul className="mt-6 flex flex-col">
              <li>
                <Link
                  href="/shop"
                  onClick={() => setIsOpen(false)}
                  className="block border-b border-hairline py-4 font-display text-2xl"
                >
                  All products
                </Link>
              </li>
              {categories.map((entry) => (
                <li key={entry.slug}>
                  <Link
                    href={`/shop/${entry.slug}`}
                    onClick={() => setIsOpen(false)}
                    className="flex items-baseline justify-between border-b border-hairline py-4 font-display text-2xl"
                  >
                    {entry.category}
                    <span className="text-xs text-ink-faint tabular-nums">
                      {entry.productCount}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>

              <Link
                href="/orders"
                onClick={() => setIsOpen(false)}
                className="mt-auto py-4 text-sm text-ink-soft underline underline-offset-4"
              >
                Track an order
              </Link>
            </nav>
          </div>,
            document.body,
          )
        : null}
    </>
  );
}
