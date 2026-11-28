import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { brands } from "./brand";
import { meta_fields } from "./meta_fields";
import { timestamps } from "./timestamps";
import { categories } from "./categories";

export const productStatusEnum = pgEnum("product_status", [
  "draft",
  "active",
  "inactive",
  "archived",
]);

export const products = pgTable(
  "products",
  {
    id: uuid("product_id").defaultRandom().primaryKey(),

    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),

    // core info:
    title: varchar("title", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 280 }).unique().notNull(),
    shortDescription: varchar("short_description", { length: 500 }),
    description: text("description"),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, {
        onDelete: "restrict",
      }),
    brandId: uuid("brand_id").references(() => brands.id, {
      onDelete: "set null",
    }),

    // thumbnail images:
    thumbnailUrl: text("thumbnail_url"),
    thumbnailAltText: varchar("thumbnail_alt_text", { length: 255 }),

    // pricing:
    price: numeric("base_price", {
      precision: 12,
      scale: 2,
    }).notNull(),
    originalPrice: numeric("compare_at_price", {
      precision: 12,
      scale: 2,
    }),

    // Has variants:
    hasVariants: boolean("has_variants").default(false).notNull(),
    specifications: jsonb("specifications").$type<Record<string, string>>(),

    // Status And Counter:
    status: productStatusEnum("product_status").default("draft").notNull(),
    isFeatured: boolean("is_featured").default(false).notNull(),
    avgRating: numeric("avg_rating", { precision: 3, scale: 2 })
      .default("0.00")
      .notNull(),
    reviewCount: integer("review_count").default(0).notNull(),
    totalSold: integer("total_sold").default(0).notNull(),
    publishedAt: timestamp("published_at", {
      withTimezone: true,
      mode: "date",
    }),

    // seo fields:
    ...meta_fields,
    ...timestamps,
  },
  (table) => [
    index("product_created_by_index").on(table.createdBy),
    index("product_status_index").on(table.status),
    index("product_is_featured_index").on(table.isFeatured),
    index("product_price_index").on(table.price),
  ],
);
