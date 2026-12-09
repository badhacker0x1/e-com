/**
 * All money in this codebase is an integer count of minor units (poisha).
 * 1 BDT = 100 poisha. Floats never touch a price — that is how rounding bugs
 * and off-by-one totals get into commerce code.
 */

const MINOR_UNITS_PER_TAKA = 100;

export function takaToMinor(taka: number): number {
  return Math.round(taka * MINOR_UNITS_PER_TAKA);
}

export function minorToTaka(minor: number): number {
  return minor / MINOR_UNITS_PER_TAKA;
}

/** "৳1,250" — whole taka, which is how BD beauty pricing is quoted. */
export function formatBdt(minor: number): string {
  const taka = minorToTaka(minor);
  const hasPoisha = minor % MINOR_UNITS_PER_TAKA !== 0;

  return `৳${taka.toLocaleString("en-BD", {
    minimumFractionDigits: hasPoisha ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export const SHIPPING_INSIDE_DHAKA_MINOR = takaToMinor(60);
export const SHIPPING_OUTSIDE_DHAKA_MINOR = takaToMinor(120);
export const FREE_SHIPPING_THRESHOLD_MINOR = takaToMinor(2000);

const DHAKA_METRO_DISTRICTS = new Set(["Dhaka", "Gazipur", "Narayanganj"]);

export function isInsideDhakaZone(district: string): boolean {
  return DHAKA_METRO_DISTRICTS.has(district.trim());
}

/**
 * Shipping is derived, never submitted by the client. The checkout route
 * recomputes it server-side from the chosen district and the cart subtotal.
 */
export function shippingForOrder(
  district: string,
  subtotalMinor: number,
): number {
  if (subtotalMinor >= FREE_SHIPPING_THRESHOLD_MINOR) return 0;

  return isInsideDhakaZone(district)
    ? SHIPPING_INSIDE_DHAKA_MINOR
    : SHIPPING_OUTSIDE_DHAKA_MINOR;
}

export function discountPercent(
  priceMinor: number,
  compareAtMinor: number | null,
): number | null {
  const hasRealDiscount =
    compareAtMinor !== null && compareAtMinor > priceMinor && compareAtMinor > 0;
  if (!hasRealDiscount) return null;

  return Math.round(((compareAtMinor - priceMinor) / compareAtMinor) * 100);
}
