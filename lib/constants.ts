/**
 * Single source of truth for domain values.
 * SQLite supports no Prisma enums, so these back the string columns in
 * prisma/schema.prisma and are re-exported as Zod enums in lib/validation.ts.
 */

export const CATEGORIES = [
  "Skin care",
  "Beauty tools",
  "Body care",
  "Hair",
  "Makeup",
  "Nails",
  "Fragrance",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Ordered lifecycle. Index position defines forward progress. */
export const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "packed",
  "shipped",
  "delivered",
] as const;

/** Terminal states reachable from any non-delivered status. */
export const TERMINAL_STATUSES = ["cancelled", "returned"] as const;

export const ALL_ORDER_STATUSES = [
  ...ORDER_STATUSES,
  ...TERMINAL_STATUSES,
] as const;

export type OrderStatus = (typeof ALL_ORDER_STATUSES)[number];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

/**
 * Which statuses an order may move to next. Prevents the admin UI from
 * offering nonsense transitions such as delivered -> pending.
 */
export function nextStatuses(current: OrderStatus): readonly OrderStatus[] {
  if (current === "delivered") return ["returned"];
  if (current === "cancelled" || current === "returned") return [];

  const forwardIndex = ORDER_STATUSES.indexOf(
    current as (typeof ORDER_STATUSES)[number],
  );
  const nextForward = ORDER_STATUSES[forwardIndex + 1];

  return nextForward ? [nextForward, "cancelled"] : ["cancelled"];
}

export const PAYMENT_METHODS = ["cod", "bkash", "nagad"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  bkash: "bKash",
  nagad: "Nagad",
};

/** Methods where the customer pays before dispatch and supplies a trx id. */
export const PREPAID_METHODS: readonly PaymentMethod[] = ["bkash", "nagad"];

export const ORDER_NUMBER_PREFIX = "AUR";

export const MAX_QUANTITY_PER_LINE = 20;

/**
 * Categories are stored as their display string ("Skin care") but appear in
 * URLs as slugs ("skin-care"), so both directions live here rather than being
 * re-derived at each call site.
 */
export function categoryToSlug(category: string): string {
  return category.toLowerCase().replace(/\s+/g, "-");
}

export function categoryFromSlug(slug: string): Category | null {
  const match = CATEGORIES.find(
    (category) => categoryToSlug(category) === slug.toLowerCase(),
  );

  return match ?? null;
}

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "newest", label: "Newest" },
] as const;

export type SortOption = (typeof SORT_OPTIONS)[number]["value"];

export function isSortOption(value: string): value is SortOption {
  return SORT_OPTIONS.some((option) => option.value === value);
}
