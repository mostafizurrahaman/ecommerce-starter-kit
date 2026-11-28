import { integer, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { carts } from "./carts";
import { variants } from "./variants";

export const cart_items = pgTable(
  "cart_items",
  {
    id: uuid("cart_item_id").defaultRandom().primaryKey(),
    cartId: uuid("cart_id")
      .notNull()
      .references(() => carts.id, {
        onDelete: "cascade",
      }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id, {
        onDelete: "cascade",
      }),
    quantity: integer("quantity").notNull().default(1),
  },
  (table) => [
    uniqueIndex("cart_variant_unique_index").on(
      table.cartId,
      table.variantId,
    ),
  ],
);
