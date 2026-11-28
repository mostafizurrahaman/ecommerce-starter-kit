import { eq } from "drizzle-orm";
import {
  boolean,
  index,
  pgTable,
  smallint,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { products } from "./products";
import { variants } from "./variants";
import { timestamps } from "./timestamps";

export const productImages = pgTable(
  "product_images",
  {
    id: uuid("image_id").defaultRandom().primaryKey(),

    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),

    variantId: uuid("variant_id").references(() => variants.id, {
      onDelete: "set null",
    }),

    imageUrl: text("image_url").notNull(),
    publicId: varchar("public_id", { length: 255 }).notNull(),
    altText: varchar("alt_text", { length: 255 }),

    isPrimary: boolean("is_primary").default(false).notNull(),
    displayOrder: smallint("display_order").default(0).notNull(),

    ...timestamps,
  },
  (table) => [
    index("product_images_product_id_index").on(table.productId),
    index("product_images_variant_id_index").on(table.variantId),
    uniqueIndex("product_images_one_primary_per_product_idx")
      .on(table.productId)
      .where(eq(table.isPrimary, true)),
  ],
);
