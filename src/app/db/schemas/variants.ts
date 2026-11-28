import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgTable,
  smallint,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { products } from "./products";
import { timestamps } from "./timestamps";
import { eq, sql } from "drizzle-orm";

export const variants = pgTable(
  "variants",
  {
    id: uuid("variant_id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, {
        onDelete: "cascade",
      }),

    // identifier:
    sku: varchar("sku", { length: 100 }).unique().notNull(),
    barcode: varchar("barcode", { length: 100 }),
    title: varchar("title", { length: 255 }),

    // price:
    price: numeric("price", {
      precision: 12,
      scale: 2,
    }).notNull(),
    originalPrice: numeric("original_price", {
      precision: 12,
      scale: 2,
    }),
    costPrice: numeric("cost_price", { precision: 12, scale: 2 }).notNull(),

    // Inventory & courier weight:
    stockQuantity: integer("stock_quantity").default(0).notNull(),
    lowStockThreshold: integer("low_stock_threshold").default(5).notNull(),
    weightGrams: integer("weight_grams").default(0).notNull(),

    // Control flags:
    isDefault: boolean("is_default").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    displayOrder: smallint("display_order").default(0).notNull(),

    ...timestamps,
  },
  (table) => [
    index("variant_product_id_index").on(table.productId),
    index("variant_is_active_index").on(table.isActive),
    uniqueIndex("variant_one_default_per_product_idx")
      .on(table.productId)
      .where(eq(table.isDefault, true)),
    check("variant_stock_non_negative", sql`${table.stockQuantity} >= 0`),
    check("variant_wight_grams_non_negative", sql`${table.weightGrams} >= 0`),
  ],
);
