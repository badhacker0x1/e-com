import "dotenv/config";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/db";
import { takaToMinor } from "../lib/money";

const BCRYPT_ROUNDS = 12;
const PLACEHOLDER_IMAGE = "/products/placeholder.svg";

type SeedVariant = { name: string; priceTaka?: number; stock: number };

type SeedProduct = {
  slug: string;
  name: string;
  brand: string;
  category: string;
  subcategory: string;
  description: string;
  priceTaka: number;
  compareAtTaka?: number;
  stock: number;
  isFeatured?: boolean;
  specs?: [string, string][];
  variants?: SeedVariant[];
};

const PRODUCTS: SeedProduct[] = [
  // ---------------- Skin care ----------------
  {
    slug: "hydra-boost-hyaluronic-serum",
    name: "Hydra Boost Hyaluronic Serum",
    brand: "Daisielle",
    category: "Skin care",
    subcategory: "Serums",
    description:
      "A weightless multi-weight hyaluronic serum that pulls water into the skin and seals it there. Fragrance-free and derm-tested for every skin type.",
    priceTaka: 890,
    compareAtTaka: 1200,
    stock: 40,
    isFeatured: true,
    specs: [
      ["Product type", "Hydrating serum"],
      ["Size", "30 ml"],
      ["Key actives", "Hyaluronic acid, panthenol"],
      ["Fragrance", "Fragrance-free"],
    ],
  },
  {
    slug: "ceramide-barrier-moisturiser",
    name: "Ceramide Barrier Moisturiser",
    brand: "Daisielle",
    category: "Skin care",
    subcategory: "Moisturisers",
    description:
      "A cushioned ceramide cream that rebuilds a stressed moisture barrier overnight without clogging pores.",
    priceTaka: 1150,
    stock: 32,
    isFeatured: true,
    specs: [
      ["Product type", "Barrier cream"],
      ["Size", "50 g"],
      ["Key actives", "Ceramide NP, squalane"],
    ],
  },
  {
    slug: "daily-mineral-spf-50",
    name: "Daily Mineral SPF 50+ PA++++",
    brand: "Daisielle",
    category: "Skin care",
    subcategory: "Sun care",
    description:
      "A no-white-cast mineral sunscreen that layers cleanly under makeup. Reef-safe filters, built for humid Dhaka afternoons.",
    priceTaka: 980,
    compareAtTaka: 1150,
    stock: 55,
    isFeatured: true,
    specs: [
      ["Product type", "Mineral sunscreen"],
      ["Size", "50 ml"],
      ["Protection", "SPF 50+ PA++++"],
    ],
  },
  {
    slug: "clay-mask-sachet-pack",
    name: "Cleansing Clay Mask Sachet Pack",
    brand: "Atelier Basics",
    category: "Skin care",
    subcategory: "Face masks",
    description:
      "Single-use clay mask sachets for a quick deep clean. Five varieties in one pack — handy for travel or trying shades of clay.",
    priceTaka: 60,
    stock: 200,
    specs: [
      ["Product type", "Clay masks & scrub sachets"],
      ["Size / set", "5 x 5 g sachets"],
      ["Options", "Five assorted varieties"],
    ],
  },
  // ---------------- Beauty tools ----------------
  {
    slug: "jade-facial-roller",
    name: "Jade Facial Roller",
    brand: "Daisielle",
    category: "Beauty tools",
    subcategory: "Face tools",
    description:
      "A cool-to-touch jade roller for morning puffiness. Dual-ended for cheeks and under-eyes.",
    priceTaka: 450,
    stock: 60,
    specs: [
      ["Product type", "Facial roller"],
      ["Material", "Natural jade"],
    ],
  },
  {
    slug: "silicone-cleansing-brush",
    name: "Silicone Cleansing Brush",
    brand: "Daisielle",
    category: "Beauty tools",
    subcategory: "Cleansing tools",
    description:
      "Soft silicone bristles that lift away sunscreen without the micro-tears a nylon brush leaves behind.",
    priceTaka: 320,
    stock: 75,
  },
  {
    slug: "heatless-curl-rod-set",
    name: "Heatless Curl Rod Set",
    brand: "Daisielle",
    category: "Beauty tools",
    subcategory: "Hair tools",
    description:
      "Satin-wrapped curl rod with two scrunchies. Overnight waves, zero heat damage.",
    priceTaka: 390,
    compareAtTaka: 500,
    stock: 48,
  },
  // ---------------- Body care ----------------
  {
    slug: "shea-whip-body-butter",
    name: "Shea Whip Body Butter",
    brand: "Daisielle",
    category: "Body care",
    subcategory: "Moisturisers",
    description:
      "Whipped shea and mango butter that melts in instead of sitting on top. Unscented.",
    priceTaka: 720,
    stock: 44,
  },
  {
    slug: "rice-bran-body-polish",
    name: "Rice Bran Body Polish",
    brand: "Daisielle",
    category: "Body care",
    subcategory: "Exfoliators",
    description:
      "A fine rice-bran scrub in a creamy base — smooths without the scratch of salt or sugar grit.",
    priceTaka: 560,
    stock: 38,
  },
  {
    slug: "niacinamide-body-lotion",
    name: "Niacinamide Body Lotion",
    brand: "Daisielle",
    category: "Body care",
    subcategory: "Moisturisers",
    description:
      "A fast-absorbing 5% niacinamide lotion for uneven tone on arms and legs.",
    priceTaka: 680,
    stock: 50,
  },
  // ---------------- Hair ----------------
  {
    slug: "rosemary-scalp-growth-oil",
    name: "Rosemary Scalp Growth Oil",
    brand: "Daisielle",
    category: "Hair",
    subcategory: "Scalp care",
    description:
      "A lightweight rosemary and castor blend with a precision scalp applicator. Non-greasy enough for daytime.",
    priceTaka: 640,
    stock: 66,
    isFeatured: true,
  },
  {
    slug: "keratin-smooth-hair-mask",
    name: "Keratin Smooth Hair Mask",
    brand: "Daisielle",
    category: "Hair",
    subcategory: "Treatments",
    description:
      "A ten-minute keratin mask for humidity frizz. Leaves slip without weighing roots down.",
    priceTaka: 790,
    stock: 29,
  },
  {
    slug: "satin-hairpin-set",
    name: "Satin Hairpin Set",
    brand: "Daisielle",
    category: "Hair",
    subcategory: "Accessories",
    description: "Six snag-free satin-finish pins in muted everyday tones.",
    priceTaka: 250,
    stock: 120,
    variants: [
      { name: "Blush", stock: 40 },
      { name: "Charcoal", stock: 40 },
      { name: "Ivory", stock: 40 },
    ],
  },
  // ---------------- Makeup ----------------
  {
    slug: "velvet-matte-liquid-lipstick",
    name: "Velvet Matte Liquid Lipstick",
    brand: "Daisielle",
    category: "Makeup",
    subcategory: "Lips",
    description:
      "A cushiony matte that wears through a meal without cracking at the corners.",
    priceTaka: 520,
    compareAtTaka: 650,
    stock: 90,
    isFeatured: true,
    variants: [
      { name: "01 Rosewood", stock: 18 },
      { name: "02 Dhaka Red", stock: 22 },
      { name: "03 Clay Nude", stock: 25 },
      { name: "04 Plum Ink", stock: 15 },
    ],
  },
  {
    slug: "second-skin-cushion-foundation",
    name: "Second-Skin Cushion Foundation",
    brand: "Daisielle",
    category: "Makeup",
    subcategory: "Face",
    description:
      "A breathable cushion with SPF 35 in shades matched to South Asian undertones.",
    priceTaka: 1290,
    stock: 36,
    variants: [
      { name: "N20 Light Neutral", stock: 8 },
      { name: "N30 Medium Neutral", stock: 12 },
      { name: "W40 Warm Tan", stock: 10 },
      { name: "W50 Deep Warm", stock: 6 },
    ],
  },
  {
    slug: "lash-lift-volume-mascara",
    name: "Lash Lift Volume Mascara",
    brand: "Daisielle",
    category: "Makeup",
    subcategory: "Eyes",
    description:
      "A curved brush that lifts straight lashes and holds the curl all day. Smudge-resistant, warm-water removable.",
    priceTaka: 480,
    stock: 70,
  },
  // ---------------- Nails ----------------
  {
    slug: "gel-effect-nail-polish",
    name: "Gel-Effect Nail Polish",
    brand: "Daisielle",
    category: "Nails",
    subcategory: "Polish",
    description:
      "A high-shine gel finish with no lamp required. Two coats, dry in ninety seconds.",
    priceTaka: 280,
    stock: 150,
    variants: [
      { name: "Milk Tea", stock: 30 },
      { name: "Cherry Lacquer", stock: 30 },
      { name: "Slate Blue", stock: 30 },
      { name: "Clear Top Coat", stock: 30 },
    ],
  },
  {
    slug: "press-on-almond-nails",
    name: "Press-On Almond Nails",
    brand: "Daisielle",
    category: "Nails",
    subcategory: "Press-ons",
    description:
      "Twenty-four reusable almond tips in mixed sizes, with adhesive tabs and a mini file.",
    priceTaka: 420,
    compareAtTaka: 520,
    stock: 85,
  },
  {
    slug: "cuticle-repair-oil-pen",
    name: "Cuticle Repair Oil Pen",
    brand: "Daisielle",
    category: "Nails",
    subcategory: "Nail care",
    description:
      "A twist-up jojoba and vitamin E pen for split cuticles. Pocket-sized, no spill.",
    priceTaka: 230,
    stock: 110,
  },
  // ---------------- Fragrance ----------------
  {
    slug: "blush-petal-eau-de-parfum",
    name: "Blush Petal Eau de Parfum",
    brand: "Daisielle",
    category: "Fragrance",
    subcategory: "Eau de parfum",
    description:
      "Lychee and peony over a soft musk. Six to eight hours of wear in humid weather.",
    priceTaka: 1850,
    stock: 22,
    isFeatured: true,
    specs: [
      ["Product type", "Eau de parfum"],
      ["Size", "50 ml"],
      ["Notes", "Lychee, peony, white musk"],
    ],
  },
  {
    slug: "oud-noir-attar-roll-on",
    name: "Oud Noir Attar Roll-On",
    brand: "Daisielle",
    category: "Fragrance",
    subcategory: "Attar",
    description:
      "An alcohol-free oud attar in a 6 ml roll-on. Warm, resinous, long-lasting on skin.",
    priceTaka: 950,
    stock: 34,
  },
  {
    slug: "body-mist-trio-set",
    name: "Body Mist Trio Set",
    brand: "Daisielle",
    category: "Fragrance",
    subcategory: "Body mist",
    description:
      "Three 100 ml mists — citrus, vanilla and jasmine — in a gift-ready box.",
    priceTaka: 1100,
    compareAtTaka: 1400,
    stock: 40,
  },
];

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME ?? "Store Owner";

  if (!email || !password) {
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env before seeding. See .env.example.",
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  await prisma.adminUser.upsert({
    where: { email },
    update: { name, passwordHash },
    create: { email, name, passwordHash },
  });

  console.log(`  admin account ready: ${email}`);
}

async function seedProducts() {
  for (const seed of PRODUCTS) {
    const data = {
      name: seed.name,
      brand: seed.brand,
      category: seed.category,
      subcategory: seed.subcategory,
      description: seed.description,
      specsJson: seed.specs ? JSON.stringify(seed.specs) : null,
      imagesJson: JSON.stringify([PLACEHOLDER_IMAGE]),
      priceMinor: takaToMinor(seed.priceTaka),
      compareAtMinor: seed.compareAtTaka ? takaToMinor(seed.compareAtTaka) : null,
      stock: seed.stock,
      isFeatured: seed.isFeatured ?? false,
      isActive: true,
    };

    const product = await prisma.product.upsert({
      where: { slug: seed.slug },
      update: data,
      create: { slug: seed.slug, ...data },
    });

    // Replace variants wholesale so re-seeding stays idempotent.
    await prisma.variant.deleteMany({ where: { productId: product.id } });

    if (seed.variants?.length) {
      await prisma.variant.createMany({
        data: seed.variants.map((variant) => ({
          productId: product.id,
          name: variant.name,
          priceMinor: variant.priceTaka ? takaToMinor(variant.priceTaka) : null,
          stock: variant.stock,
        })),
      });
    }
  }

  const variantCount = await prisma.variant.count();
  console.log(`  ${PRODUCTS.length} products, ${variantCount} variants ready`);
}

async function main() {
  console.log("Seeding...");
  await seedAdmin();
  await seedProducts();
  console.log("Done.");
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
