import { eq } from "drizzle-orm";
import { db } from "../db";
import {
  attribute_values,
  attributes,
  banners,
  brands,
  categories,
  categoryAttributes,
  productImages,
  products,
  siteSettings,
  variantAttributeValues,
  variants,
} from "../db/schemas";
import { createSlug, logger } from "../utils";
import { seedSuperAdmin } from "./seed-super-admin";

/**
 * Idempotent demo data: safe to run repeatedly (rows are matched by slug / sku / key
 * and skipped when they already exist). Never deletes anything.
 * Images are placeholder URLs; replace them from the dashboard.
 */

const img = (seed: string, size = 800) =>
  `https://picsum.photos/seed/${seed}/${size}/${size}`;

type SeedCategory = { title: string; children?: SeedCategory[] };

/** Up to three levels; all of them are shown in the storefront navigation / mega menu. */
const CATEGORIES: SeedCategory[] = [
  {
    title: "Electronics",
    children: [
      {
        title: "Smartphones",
        children: [{ title: "Android Phones" }, { title: "Feature Phones" }, { title: "Phone Accessories" }],
      },
      {
        title: "Headphones",
        children: [{ title: "Wireless Headphones" }, { title: "Wired Headphones" }, { title: "Earbuds" }],
      },
      { title: "Laptops", children: [{ title: "Gaming Laptops" }, { title: "Ultrabooks" }] },
      { title: "Smart Watches" },
    ],
  },
  {
    title: "Fashion",
    children: [
      {
        title: "Men's Wear",
        children: [{ title: "T-Shirts" }, { title: "Shirts" }, { title: "Panjabi" }, { title: "Trousers" }],
      },
      {
        title: "Women's Wear",
        children: [{ title: "Kurti" }, { title: "Saree" }, { title: "Three Piece" }],
      },
      { title: "Kids Wear" },
      { title: "Bags & Accessories" },
    ],
  },
  {
    title: "Home & Living",
    children: [
      { title: "Kitchen", children: [{ title: "Cookware" }, { title: "Appliances" }] },
      { title: "Decor" },
      { title: "Bedding" },
    ],
  },
];

/** Variant attributes: the storefront builds its option pickers (Color, Size, ...) from these. */
const ATTRIBUTES = [
  {
    name: "Color",
    displayType: "color_swatch",
    values: [
      { value: "Black", colorHex: "#111111" },
      { value: "White", colorHex: "#f5f5f5" },
      { value: "Silver", colorHex: "#c0c0c0" },
    ],
  },
  { name: "Storage", displayType: "text", values: [{ value: "128GB" }, { value: "256GB" }] },
  {
    name: "Size",
    displayType: "text",
    values: [{ value: "S" }, { value: "M" }, { value: "L" }, { value: "XL" }],
  },
] as const;

const BRANDS = ["Nova", "Urban Co", "Aster", "Kora"] as const;

type SeedProduct = {
  title: string;
  category: string;
  brand: (typeof BRANDS)[number];
  price: number;
  originalPrice?: number;
  featured?: boolean;
  variants: {
    title: string;
    sku: string;
    price: number;
    stock: number;
    attrs?: Record<string, string>;
  }[];
};

const PRODUCTS: SeedProduct[] = [
  {
    title: "Nova X1 Smartphone",
    category: "Smartphones",
    brand: "Nova",
    price: 32999,
    originalPrice: 36999,
    featured: true,
    variants: [
      { title: "128GB / Black", sku: "NOVA-X1-128-BLK", price: 32999, stock: 25, attrs: { Storage: "128GB", Color: "Black" } },
      { title: "256GB / Silver", sku: "NOVA-X1-256-SLV", price: 37999, stock: 12, attrs: { Storage: "256GB", Color: "Silver" } },
    ],
  },
  {
    title: "Aster Wireless Headphones",
    category: "Headphones",
    brand: "Aster",
    price: 4499,
    originalPrice: 5499,
    featured: true,
    variants: [
      { title: "Black", sku: "AST-WH-BLK", price: 4499, stock: 40, attrs: { Color: "Black" } },
      { title: "White", sku: "AST-WH-WHT", price: 4499, stock: 30, attrs: { Color: "White" } },
    ],
  },
  {
    title: "Urban Co Cotton T-Shirt",
    category: "Men's Wear",
    brand: "Urban Co",
    price: 799,
    originalPrice: 999,
    variants: [
      { title: "M", sku: "UC-TS-M", price: 799, stock: 60, attrs: { Size: "M" } },
      { title: "L", sku: "UC-TS-L", price: 799, stock: 50, attrs: { Size: "L" } },
      { title: "XL", sku: "UC-TS-XL", price: 849, stock: 35, attrs: { Size: "XL" } },
    ],
  },
  {
    title: "Kora Printed Kurti",
    category: "Women's Wear",
    brand: "Kora",
    price: 1599,
    featured: true,
    variants: [
      { title: "S", sku: "KORA-KU-S", price: 1599, stock: 20, attrs: { Size: "S" } },
      { title: "M", sku: "KORA-KU-M", price: 1599, stock: 28, attrs: { Size: "M" } },
    ],
  },
  {
    title: "Aster Non-stick Fry Pan",
    category: "Kitchen",
    brand: "Aster",
    price: 1899,
    originalPrice: 2299,
    variants: [{ title: "26cm", sku: "AST-FP-26", price: 1899, stock: 45 }],
  },
  {
    title: "Kora Ceramic Vase",
    category: "Decor",
    brand: "Kora",
    price: 1250,
    variants: [{ title: "Standard", sku: "KORA-VS-STD", price: 1250, stock: 18 }],
  },
];

const SETTINGS: Record<string, unknown> = {
  site_meta: {
    siteName: "EcomPlan Store",
    // Used for canonical URLs, sitemap.xml and JSON-LD. Change to the real domain in production.
    siteUrl: "http://localhost:3000",
    tagline: "Quality products, delivered fast",
    metaTitle: "EcomPlan Store | Shop Online",
    metaDescription:
      "Shop electronics, fashion and home essentials with fast delivery across Bangladesh.",
    keywords: ["online shopping", "bangladesh", "electronics", "fashion"],
    copyrightText: "© EcomPlan Store. All rights reserved.",
  },
  contact_info: {
    email: "hello@example.com",
    supportEmail: "support@example.com",
    phone: "+8801700000000",
    address: "House 1, Road 1, Dhanmondi, Dhaka",
    city: "Dhaka",
    country: "Bangladesh",
    businessHours: "Sat - Thu, 10:00 AM - 8:00 PM",
  },
  social_links: {
    facebook: "https://facebook.com/example",
    instagram: "https://instagram.com/example",
  },
  shipping_charge: {
    insideDhaka: 60,
    outsideDhaka: 120,
    freeShippingThreshold: 5000,
    isFreeShippingEnabled: true,
    estimatedDaysInsideDhaka: "1-2 days",
    estimatedDaysOutsideDhaka: "3-5 days",
  },
  delivery_fee_type: { insideDhaka: 60, outsideDhaka: 120 },
  payment_details: {
    bkash: "01700000000",
    nagad: "01700000000",
    rocket: "017000000000",
    instructions: "Send the total amount, then enter the transaction ID and your sender number at checkout.",
  },
};

export const seedSampleData = async () => {
  logger.info("Seeding sample data...");
  const adminId = await seedSuperAdmin();

  // Site settings
  for (const [key, value] of Object.entries(SETTINGS)) {
    await db
      .insert(siteSettings)
      .values({ key: key as never, value })
      .onConflictDoNothing({ target: siteSettings.key });
  }

  // Categories (recursive; ids are looked up by title for the products below)
  const categoryIds = new Map<string, string>();
  const seedCategories = async (nodes: SeedCategory[], parentId: string | null, depth: number) => {
    let order = 0;
    for (const node of nodes) {
      const id = await upsertCategory(node.title, parentId, depth, order++);
      categoryIds.set(node.title, id);
      if (node.children) await seedCategories(node.children, id, depth + 1);
    }
  };
  await seedCategories(CATEGORIES, null, 1);

  // Brands
  const brandIds = new Map<string, string>();
  let brandOrder = 0;
  for (const name of BRANDS) {
    const slug = createSlug(name);
    await db
      .insert(brands)
      .values({
        name,
        slug,
        imageUrl: img(`brand-${slug}`, 400),
        imageAltText: `${name} logo`,
        isFeatured: true,
        displayOrder: brandOrder++,
      })
      .onConflictDoNothing({ target: brands.slug });
    const [row] = await db
      .select({ id: brands.id })
      .from(brands)
      .where(eq(brands.slug, slug));
    brandIds.set(name, row!.id);
  }

  // Products + variants + images
  for (const p of PRODUCTS) {
    const slug = createSlug(p.title);
    const [existing] = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, slug));
    if (existing) continue;

    await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(products)
        .values({
          createdBy: adminId,
          title: p.title,
          slug,
          shortDescription: `${p.title} - demo product.`,
          description: `${p.title}. Sample product created by the seed script.`,
          categoryId: categoryIds.get(p.category)!,
          brandId: brandIds.get(p.brand)!,
          thumbnailUrl: img(slug),
          thumbnailAltText: p.title,
          price: p.price.toFixed(2),
          originalPrice: p.originalPrice?.toFixed(2),
          hasVariants: p.variants.length > 1,
          status: "active",
          isFeatured: p.featured ?? false,
          publishedAt: new Date(),
        })
        .returning({ id: products.id });

      await tx.insert(variants).values(
        p.variants.map((v, i) => ({
          productId: created!.id,
          sku: v.sku,
          title: v.title,
          price: v.price.toFixed(2),
          originalPrice: p.originalPrice?.toFixed(2),
          costPrice: Math.round(v.price * 0.7).toFixed(2),
          stockQuantity: v.stock,
          isDefault: i === 0,
          displayOrder: i,
        })),
      );

      await tx.insert(productImages).values({
        productId: created!.id,
        imageUrl: img(slug),
        publicId: `seed/${slug}`,
        altText: p.title,
        isPrimary: true,
      });
    });
  }

  // Attributes, their values, category links and per-variant attribute values (idempotent)
  const valueIds = new Map<string, string>(); // "Attribute:Value" -> attribute value id
  const attributeIds = new Map<string, string>();
  for (const [order, attr] of ATTRIBUTES.entries()) {
    const slug = createSlug(attr.name);
    await db
      .insert(attributes)
      .values({ name: attr.name, slug, displayType: attr.displayType, sortOrder: order })
      .onConflictDoNothing({ target: attributes.slug });
    const [row] = await db
      .select({ id: attributes.id })
      .from(attributes)
      .where(eq(attributes.slug, slug));
    attributeIds.set(attr.name, row!.id);

    for (const [valueOrder, item] of attr.values.entries()) {
      const valueSlug = createSlug(`${attr.name}-${item.value}`);
      await db
        .insert(attribute_values)
        .values({
          attributeId: row!.id,
          value: item.value,
          slug: valueSlug,
          colorHex: "colorHex" in item ? item.colorHex : null,
          sortOrder: valueOrder,
        })
        .onConflictDoNothing({ target: attribute_values.slug });
      const [valueRow] = await db
        .select({ id: attribute_values.id })
        .from(attribute_values)
        .where(eq(attribute_values.slug, valueSlug));
      valueIds.set(`${attr.name}:${item.value}`, valueRow!.id);
    }
  }

  for (const p of PRODUCTS) {
    const usedAttrs = new Set(p.variants.flatMap((v) => Object.keys(v.attrs ?? {})));
    for (const name of usedAttrs) {
      await db
        .insert(categoryAttributes)
        .values({ categoryId: categoryIds.get(p.category)!, attributeId: attributeIds.get(name)! })
        .onConflictDoNothing();
    }
    for (const v of p.variants) {
      const [variantRow] = await db
        .select({ id: variants.id })
        .from(variants)
        .where(eq(variants.sku, v.sku));
      if (!variantRow) continue;
      for (const [attrName, value] of Object.entries(v.attrs ?? {})) {
        await db
          .insert(variantAttributeValues)
          .values({ variantId: variantRow.id, attributeValueId: valueIds.get(`${attrName}:${value}`)! })
          .onConflictDoNothing();
      }
    }
  }

  // Banners (only when none exist)
  const existingBanners = await db.$count(banners);
  if (existingBanners === 0) {
    const now = new Date();
    const end = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    await db.insert(banners).values(
      ["New Season Sale", "Free Delivery Over 5000"].map((title, i) => ({
        title,
        imageUrl: img(`banner-${i}`, 1600),
        startsAt: now,
        endsAt: end,
      })),
    );
  }

  logger.info("Sample data seeded.");
};

async function upsertCategory(
  title: string,
  parentId: string | null,
  depth: number,
  displayOrder: number,
): Promise<string> {
  const slug = createSlug(title);
  await db
    .insert(categories)
    .values({
      title,
      slug,
      parentId,
      depth,
      displayOrder,
      imageUrl: img(`cat-${slug}`, 600),
      imageAltText: title,
      isFeatured: depth === 1,
      isShowNav: true,
    })
    .onConflictDoNothing({ target: categories.slug });
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.slug, slug));
  return row!.id;
}

// Run directly (`bun run seed`, or `npx tsx src/app/seeds/seed-sample-data.ts`)
if (/seed-sample-data\.[cm]?[jt]s$/.test(process.argv[1] ?? "")) {
  seedSampleData()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error("Seeding failed", err);
      process.exit(1);
    });
}
