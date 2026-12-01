import {
  boolean,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  uuid,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

import { timestamps } from "./timestamps";

export const categoryStatusEnum = pgEnum("category_status", [
  "active",
  "inactive",
  "archived",
]);

export const categories = pgTable(
  "categories",
  {
    id: uuid("category_id").defaultRandom().primaryKey(),

    // Self-referencing parent category
    parentId: uuid("parent_id").references((): AnyPgColumn => categories.id, {
      onDelete: "restrict",
    }),

    title: varchar("title", { length: 255 }).notNull(),

    description: text("description"),

    slug: varchar("slug", { length: 255 }).unique().notNull(),

    imageUrl: text("image_url"),

    imageAltText: varchar("image_alt_text", { length: 255 }),

    // Hierarchy level
    depth: smallint("depth").default(1).notNull(),

    status: categoryStatusEnum("status").default("active").notNull(),

    displayOrder: smallint("display_order").default(0).notNull(),

    isFeatured: boolean("is_featured").default(false).notNull(),
    isShowNav: boolean("is_show_nav").default(false).notNull(),

    // SEO fields
    metaTitle: varchar("meta_title", { length: 100 }),

    metaDescription: varchar("meta_description", { length: 180 }),

    ogImageUrl: text("og_image_url"),

    ...timestamps,
  },
  (table) => [
    index("category_parent_id_index").on(table.parentId),
    index("category_status_index").on(table.status),
    index("category_display_order_index").on(table.displayOrder),
  ],
);

export type TCategoryInsertPayloadType = typeof categories.$inferInsert;
export type TCategoryGetPayloadType = typeof categories.$inferSelect;
