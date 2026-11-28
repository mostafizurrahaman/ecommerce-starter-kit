import { index, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { attribute_values } from "./attribute_values";
import { timestamps } from "./timestamps";
import { variants } from "./variants";

export const variantAttributeValues = pgTable(
  "variant_attribute_values",
  {
    id: uuid("variant_attribute_value_id").defaultRandom().primaryKey(),

    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id, { onDelete: "cascade" }),

    attributeValueId: uuid("attribute_value_id")
      .notNull()
      .references(() => attribute_values.id, { onDelete: "restrict" }),

    ...timestamps,
  },
  (table) => [
    uniqueIndex("variant_attribute_value_unique_idx").on(
      table.variantId,
      table.attributeValueId,
    ),
    index("vav_attribute_value_id_idx").on(table.attributeValueId),
  ],
);
