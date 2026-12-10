"use client";

import { useEffect } from "react";

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin error:", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-lg py-20 text-center">
      <h1 className="font-display text-title">Something went wrong</h1>
      <p className="mt-4 text-sm leading-relaxed text-ink-soft">
        The dashboard could not load this view. Nothing was changed.
      </p>
      {error.digest ? (
        <p className="mt-3 text-xs text-ink-faint">Reference: {error.digest}</p>
      ) : null}
      <button
        type="button"
        onClick={reset}
        className="mt-8 bg-ink px-7 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
      >
        Try again
      </button>
    </div>
  );
}
