import {
  boolean,
  index,
  pgTable,
  smallint,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { categories } from "./categories";
import { attributes } from "./attributes";
import { timestamps } from "./timestamps";

export const categoryAttributes = pgTable(
  "category_attributes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, {
        onDelete: "cascade",
      }),
    attributeId: uuid("attribute_id")
      .notNull()
      .references(() => attributes.id, {
        onDelete: "cascade",
      }),

    isRequired: boolean("is_required").default(false).notNull(),
    isFilterable: boolean("is_filterable").default(true).notNull(),
    displayOrder: smallint("display_order").default(0).notNull(),

    ...timestamps,
  },
  (table) => [
    uniqueIndex("category_attribute_unique_idx").on(
      table.categoryId,
      table.attributeId,
    ),
    index("category_attribute_attr_id_idx").on(table.attributeId),
  ],
);
