import Link from "next/link";
import { cacheLife } from "next/cache";
import { BRAND } from "@/lib/brand";
import { CATEGORIES, categoryToSlug } from "@/lib/constants";

const HELP_LINKS = [
  { href: "/orders", label: "Track your order" },
  { href: "/shop", label: "Shop all products" },
] as const;

export async function SiteFooter() {
  // Cached so the copyright year is computed at prerender rather than blocking
  // the static shell; it refreshes about once a day, which is plenty for a year.
  "use cache";
  cacheLife("days");

  const year = new Date().getFullYear();

  return (
    <footer className="grain relative overflow-hidden bg-noir text-ivory">
      {/* Decorative floral motif, echoing the dark floral footer of the
          reference site. Hidden from assistive tech. */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-20 h-[420px] w-[420px] text-ivory/[0.055]"
        viewBox="0 0 200 200"
        fill="currentColor"
      >
        <path d="M100 12c8 26 2 44-10 58 18-8 36-6 50 6-22 4-36 16-42 34 16-10 34-10 48 2-20 8-32 22-34 42-10-18-26-28-46-28 14-12 20-28 16-46-12 16-30 24-50 22 16-14 24-32 20-52 18 10 36 8 50-4-16-10-24-26-22-46 10 8 20 12 20 12z" />
      </svg>

      <div className="relative mx-auto max-w-[1400px] px-gutter py-16">
        <div className="grid gap-12 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <p className="font-display text-3xl">{BRAND.name}</p>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ivory/70">
              {BRAND.description}
            </p>
          </div>

          <nav aria-label="Shop by category">
            <h2 className="text-[0.6875rem] uppercase tracking-[0.18em] text-ivory/50">
              Shop
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {CATEGORIES.map((category) => (
                <li key={category}>
                  <Link
                    href={`/shop/${categoryToSlug(category)}`}
                    className="text-ivory/80 underline-offset-4 transition-colors duration-[160ms] hover:text-ivory hover:underline"
                  >
                    {category}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="text-[0.6875rem] uppercase tracking-[0.18em] text-ivory/50">
              Help
            </h2>
            <ul className="mt-4 space-y-2.5 text-sm">
              {HELP_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-ivory/80 underline-offset-4 transition-colors duration-[160ms] hover:text-ivory hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={`mailto:${BRAND.supportEmail}`}
                  className="text-ivory/80 underline-offset-4 transition-colors duration-[160ms] hover:text-ivory hover:underline"
                >
                  {BRAND.supportEmail}
                </a>
              </li>
              <li className="text-ivory/60">{BRAND.supportPhone}</li>
            </ul>
          </div>
        </div>

        <p className="mt-14 border-t border-ivory/15 pt-6 text-xs text-ivory/45">
          &copy; {year} {BRAND.name}. Prices in Bangladeshi taka.
        </p>
      </div>
    </footer>
  );
}
