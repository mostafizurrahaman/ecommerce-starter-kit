import {
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { orders } from "./orders";
import { variants } from "./variants";

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("order_items").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, {
        onDelete: "cascade",
      }),
    variantId: uuid("variant_id").references(() => variants.id, {
      onDelete: "set null",
    }),
    productTitle: varchar("product_title", { length: 255 }).notNull(),
    variantSku: varchar("variant_sku", { length: 100 }).notNull(),
    attributeSummary: jsonb("attribute_summary").notNull(),
    unitPrice: numeric("unit_price", {
      precision: 12,
      scale: 2,
    }).notNull(),
    quantity: integer("quantity").notNull(),
    lineTotal: numeric("line_total", {
      precision: 12,
      scale: 2,
    }).notNull(),
  },
  (table) => {
    return [
      index("order_item_order_idx").on(table.orderId),
      index("order_item_variant_idx").on(table.variantId),
    ];
  },
);
