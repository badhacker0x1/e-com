/**
 * Store identity in one place.
 *
 * The domain (ezmartx.com) and the store name are deliberately different;
 * nothing here should be derived from the other.
 *
 * Still placeholders, and visible to customers on every page — replace before
 * launch: supportPhone, and supportEmail if that mailbox does not exist yet.
 */
export const BRAND = {
  name: "Daisielle",
  tagline: "Hydration-first beauty",
  description:
    "Serums, creams and SPF that drench your skin in water and keep it there. Fragrance-free, derm-tested, made for every skin type.",
  supportPhone: "+880 1700 000000",
  supportEmail: "hello@ezmartx.com",
  instagramHandle: "daisielle",
  deliveryNote: "Delivery across Bangladesh in 2–5 days",
} as const;
