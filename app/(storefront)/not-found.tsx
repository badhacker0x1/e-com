import Link from "next/link";

export default function StorefrontNotFound() {
  return (
    <div className="mx-auto max-w-xl px-gutter py-section text-center">
      <p className="eyebrow">Not found</p>
      <h1 className="mt-4 font-display text-display font-light leading-tight">
        This page has moved on
      </h1>
      <p className="mx-auto mt-5 max-w-md text-sm leading-relaxed text-ink-soft">
        The product or page you were looking for is not here. It may have sold
        out and been retired.
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link
          href="/shop"
          className="bg-ink px-7 py-3.5 text-sm uppercase tracking-[0.14em] text-ivory transition-colors duration-[160ms] hover:bg-clay-deep"
        >
          Shop all
        </Link>
        <Link
          href="/orders"
          className="px-7 py-3.5 text-sm uppercase tracking-[0.14em] underline decoration-clay/50 underline-offset-[6px] hover:text-clay-deep"
        >
          Track an order
        </Link>
      </div>
    </div>
  );
}
